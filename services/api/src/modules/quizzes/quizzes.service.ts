import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { LlmService } from '../../common/llm/llm.service';
import { SelfMapService } from '../../common/self-map/self-map.service';
import { JwtPayload } from '@sahayak/shared';
import { z } from 'zod';

const BLOOM_LEVELS = ['REMEMBER', 'UNDERSTAND', 'APPLY', 'ANALYZE', 'EVALUATE', 'CREATE'] as const;
const REASONING_TYPES = ['recall', 'comprehension', 'application', 'analysis'] as const;

/** Accepts [{key,label}] or a {"a": "label"} map (models emit both). */
type QuizOption = { key: string; label: string };
const OptionsSchema: z.ZodType<QuizOption[], z.ZodTypeDef, unknown> = z.preprocess(
  (val) => {
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      return Object.entries(val as Record<string, unknown>).map(([key, label]) => ({
        key,
        label: String(label),
      }));
    }
    return val;
  },
  z.array(z.object({ key: z.string().min(1).max(2), label: z.string().min(1) })).min(3).max(5),
);

/** Shape the LLM must return for quiz generation. */
const GeneratedQuizSchema = z.object({
  title: z.string().min(3),
  questions: z
    .array(
      z.object({
        type: z.enum(['MCQ', 'SHORT_ANSWER']),
        prompt: z.string().min(5),
        options: OptionsSchema.optional(),
        correctOptionKey: z.string().optional(),
        modelAnswer: z.string().optional(),
        marks: z.number().min(0.5).max(10),
        bloomLevel: z.enum(BLOOM_LEVELS),
        reasoningType: z.enum(REASONING_TYPES),
        learningOutcome: z.string().optional(),
      }),
    )
    .min(3)
    .max(25),
});

/** Shape the LLM must return when grading short answers (batched). */
const GradingSchema = z.object({
  grades: z.array(
    z.object({
      questionId: z.string(),
      marksAwarded: z.number().min(0),
      feedback: z.string().min(3).max(400),
      confidence: z.number().min(0).max(1),
    }),
  ),
});

interface SubmittedAnswer {
  questionId: string;
  selectedOptionKey?: string;
  answerText?: string;
  timeMs?: number;
  answerChanges?: number;
}

@Injectable()
export class QuizzesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly llm: LlmService,
    private readonly selfMap: SelfMapService,
  ) {}

  // ---------- Teacher: generation & lifecycle ----------

  async generateQuiz(
    user: JwtPayload,
    params: {
      classGroupId: string;
      subjectName: string;
      grade: number;
      topic: string;
      questionCount: number;
      timeLimitMin?: number;
    },
  ) {
    const classGroup = await this.prisma.classGroup.findFirst({
      where: { id: params.classGroupId, institutionId: user.institutionId, deletedAt: null },
    });
    if (!classGroup) {
      throw new NotFoundException({ code: 'CLASS_NOT_FOUND', message: 'Class not found' });
    }

    // Reuse Subject rows; find-or-create by name within the institution
    let subject = await this.prisma.subject.findFirst({
      where: {
        institutionId: user.institutionId,
        name: { equals: params.subjectName.trim(), mode: 'insensitive' },
        deletedAt: null,
      },
    });
    if (!subject) {
      subject = await this.prisma.subject.create({
        data: { institutionId: user.institutionId, name: params.subjectName.trim() },
      });
    }

    const mcqCount = Math.ceil(params.questionCount * 0.6);
    const shortCount = params.questionCount - mcqCount;

    const prompt = `You are an expert CBSE teacher creating a digital practice quiz that reveals HOW students think, not just what they remember.

Specs:
- Subject: ${params.subjectName} | Grade: ${params.grade} | Topic: ${params.topic}
- Exactly ${params.questionCount} questions: ${mcqCount} MCQ + ${shortCount} SHORT_ANSWER
- MCQ: exactly 4 options with keys "a","b","c","d"; set correctOptionKey; plausible distractors that expose common misconceptions
- SHORT_ANSWER: set modelAnswer as a concise marking rubric (what a full-marks answer must contain)
- Distribute questions across AT LEAST 4 Bloom levels (REMEMBER, UNDERSTAND, APPLY, ANALYZE, EVALUATE, CREATE) — tag each question's bloomLevel honestly
- Tag each question's reasoningType: recall | comprehension | application | analysis
- marks: 1 for REMEMBER/UNDERSTAND, 2 for APPLY/ANALYZE, 3 for EVALUATE/CREATE
- learningOutcome: one short phrase per question ("solves linear equations with one variable")
- Age-appropriate, clear, simple English

Return JSON exactly in this shape (options is an ARRAY of objects):
{"title": "...", "questions": [{"type": "MCQ", "prompt": "...", "options": [{"key": "a", "label": "..."}, {"key": "b", "label": "..."}, {"key": "c", "label": "..."}, {"key": "d", "label": "..."}], "correctOptionKey": "b", "marks": 1, "bloomLevel": "REMEMBER", "reasoningType": "recall", "learningOutcome": "..."}, {"type": "SHORT_ANSWER", "prompt": "...", "modelAnswer": "...", "marks": 2, "bloomLevel": "APPLY", "reasoningType": "application", "learningOutcome": "..."}]}`;

    const generated = await this.llm.completeJson({
      user,
      feature: 'quiz.generate',
      promptVersion: 'v1',
      maxTokens: 4000,
      messages: [{ role: 'user', content: prompt }],
      schema: GeneratedQuizSchema,
    });

    // Sanity: MCQ must have options + correct key; SHORT_ANSWER must have rubric
    const cleanQuestions = generated.questions.filter((q) =>
      q.type === 'MCQ'
        ? q.options && q.options.length >= 3 && q.correctOptionKey
        : !!q.modelAnswer,
    );
    if (cleanQuestions.length < 3) {
      throw new BadRequestException({
        code: 'GENERATION_TOO_WEAK',
        message: 'Generated quiz had too few valid questions — please try again',
      });
    }

    const totalMarks = cleanQuestions.reduce((s, q) => s + q.marks, 0);

    return this.prisma.quiz.create({
      data: {
        institutionId: user.institutionId,
        teacherId: user.userId,
        classGroupId: params.classGroupId,
        subjectId: subject.id,
        title: generated.title,
        topic: params.topic,
        grade: params.grade,
        timeLimitMin: params.timeLimitMin,
        totalMarks,
        questions: {
          create: cleanQuestions.map((q, i) => ({
            orderIndex: i,
            type: q.type,
            prompt: q.prompt,
            options: q.options ?? undefined,
            correctOptionKey: q.correctOptionKey,
            modelAnswer: q.modelAnswer,
            marks: q.marks,
            bloomLevel: q.bloomLevel,
            reasoningType: q.reasoningType,
            learningOutcome: q.learningOutcome,
          })),
        },
      },
      include: { questions: { orderBy: { orderIndex: 'asc' } } },
    });
  }

  async listForTeacher(user: JwtPayload) {
    const quizzes = await this.prisma.quiz.findMany({
      where: { institutionId: user.institutionId, teacherId: user.userId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      take: 30,
      include: { _count: { select: { questions: true, attempts: true } } },
    });
    const classIds = [...new Set(quizzes.map((q) => q.classGroupId))];
    const classes = classIds.length
      ? await this.prisma.classGroup.findMany({
          where: { id: { in: classIds } },
          select: { id: true, name: true },
        })
      : [];
    const classById = new Map(classes.map((c) => [c.id, c.name]));
    return quizzes.map((q) => ({
      id: q.id,
      title: q.title,
      topic: q.topic,
      grade: q.grade,
      status: q.status,
      totalMarks: Number(q.totalMarks),
      className: classById.get(q.classGroupId) || '?',
      questionCount: q._count.questions,
      attemptCount: q._count.attempts,
      createdAt: q.createdAt,
    }));
  }

  async getForTeacher(user: JwtPayload, quizId: string) {
    const quiz = await this.prisma.quiz.findFirst({
      where: { id: quizId, institutionId: user.institutionId, deletedAt: null },
      include: { questions: { orderBy: { orderIndex: 'asc' } } },
    });
    if (!quiz) throw new NotFoundException({ code: 'QUIZ_NOT_FOUND', message: 'Quiz not found' });
    return quiz;
  }

  async updateQuestion(
    user: JwtPayload,
    questionId: string,
    patch: { correctOptionKey?: string; marks?: number; modelAnswer?: string },
  ) {
    const question = await this.prisma.quizQuestion.findFirst({
      where: { id: questionId, quiz: { institutionId: user.institutionId } },
      include: { quiz: true },
    });
    if (!question) throw new NotFoundException({ code: 'QUESTION_NOT_FOUND', message: 'Not found' });
    if (question.quiz.status !== 'DRAFT') {
      throw new BadRequestException({
        code: 'QUIZ_NOT_DRAFT',
        message: 'Only draft quizzes can be edited',
      });
    }
    const updated = await this.prisma.quizQuestion.update({
      where: { id: questionId },
      data: patch,
    });
    if (patch.marks !== undefined) await this.recomputeTotal(question.quizId);
    return updated;
  }

  async removeQuestion(user: JwtPayload, questionId: string) {
    const question = await this.prisma.quizQuestion.findFirst({
      where: { id: questionId, quiz: { institutionId: user.institutionId } },
      include: { quiz: { include: { _count: { select: { questions: true } } } } },
    });
    if (!question) throw new NotFoundException({ code: 'QUESTION_NOT_FOUND', message: 'Not found' });
    if (question.quiz.status !== 'DRAFT') {
      throw new BadRequestException({ code: 'QUIZ_NOT_DRAFT', message: 'Only draft quizzes can be edited' });
    }
    if (question.quiz._count.questions <= 3) {
      throw new BadRequestException({ code: 'MIN_QUESTIONS', message: 'A quiz needs at least 3 questions' });
    }
    await this.prisma.quizQuestion.delete({ where: { id: questionId } });
    await this.recomputeTotal(question.quizId);
    return { removed: true };
  }

  private async recomputeTotal(quizId: string) {
    const questions = await this.prisma.quizQuestion.findMany({ where: { quizId } });
    const total = questions.reduce((s, q) => s + Number(q.marks), 0);
    await this.prisma.quiz.update({ where: { id: quizId }, data: { totalMarks: total } });
  }

  async publish(user: JwtPayload, quizId: string) {
    const quiz = await this.getForTeacher(user, quizId);
    if (quiz.status !== 'DRAFT') {
      throw new BadRequestException({ code: 'ALREADY_PUBLISHED', message: 'Quiz is not a draft' });
    }
    return this.prisma.quiz.update({
      where: { id: quizId },
      data: { status: 'PUBLISHED', publishedAt: new Date() },
    });
  }

  // ---------- Student: assigned / attempt / submit ----------

  private async getStudentContext(user: JwtPayload) {
    const studentUser = await this.prisma.user.findFirst({
      where: { id: user.userId, institutionId: user.institutionId, role: 'STUDENT' },
      include: { person: { include: { studentProfile: true } } },
    });
    if (!studentUser?.person) {
      throw new BadRequestException({ code: 'NOT_A_STUDENT', message: 'Student account required' });
    }
    return {
      personId: studentUser.person.id,
      firstName: studentUser.person.firstName,
      classGroupId: studentUser.person.studentProfile?.classGroupId ?? null,
    };
  }

  /** Published quizzes for the student's class, un-attempted first ("what to do next"). */
  async assignedForStudent(user: JwtPayload) {
    const { personId, classGroupId } = await this.getStudentContext(user);
    if (!classGroupId) return [];

    const quizzes = await this.prisma.quiz.findMany({
      where: {
        institutionId: user.institutionId,
        classGroupId,
        status: 'PUBLISHED',
        deletedAt: null,
      },
      orderBy: { publishedAt: 'desc' },
      take: 20,
      include: {
        _count: { select: { questions: true } },
        attempts: { where: { personId }, select: { id: true, status: true, marksObtained: true } },
      },
    });

    const mapped = quizzes.map((q) => ({
      id: q.id,
      title: q.title,
      topic: q.topic,
      totalMarks: Number(q.totalMarks),
      timeLimitMin: q.timeLimitMin,
      questionCount: q._count.questions,
      publishedAt: q.publishedAt,
      attempt: q.attempts[0]
        ? {
            id: q.attempts[0].id,
            status: q.attempts[0].status,
            marksObtained: q.attempts[0].marksObtained !== null ? Number(q.attempts[0].marksObtained) : null,
          }
        : null,
    }));
    // Sequence, not library: pending work first
    return mapped.sort((a, b) => (a.attempt ? 1 : 0) - (b.attempt ? 1 : 0));
  }

  async startAttempt(user: JwtPayload, quizId: string) {
    const { personId, classGroupId } = await this.getStudentContext(user);
    const quiz = await this.prisma.quiz.findFirst({
      where: { id: quizId, institutionId: user.institutionId, status: 'PUBLISHED', deletedAt: null },
      include: { questions: { orderBy: { orderIndex: 'asc' } } },
    });
    if (!quiz) throw new NotFoundException({ code: 'QUIZ_NOT_FOUND', message: 'Quiz not found' });
    if (quiz.classGroupId !== classGroupId) {
      throw new BadRequestException({ code: 'NOT_YOUR_CLASS', message: 'This quiz is not assigned to your class' });
    }

    const existing = await this.prisma.quizAttempt.findUnique({
      where: { quizId_personId: { quizId, personId } },
    });
    if (existing && existing.status !== 'IN_PROGRESS') {
      throw new BadRequestException({ code: 'ALREADY_ATTEMPTED', message: 'You have already taken this quiz' });
    }
    const attempt =
      existing ??
      (await this.prisma.quizAttempt.create({
        data: { institutionId: user.institutionId, quizId, personId },
      }));

    // Never leak answers to the student
    return {
      attemptId: attempt.id,
      quiz: {
        id: quiz.id,
        title: quiz.title,
        topic: quiz.topic,
        timeLimitMin: quiz.timeLimitMin,
        totalMarks: Number(quiz.totalMarks),
      },
      questions: quiz.questions.map((q) => ({
        id: q.id,
        orderIndex: q.orderIndex,
        type: q.type,
        prompt: q.prompt,
        options: q.options,
        marks: Number(q.marks),
        bloomLevel: q.bloomLevel,
      })),
    };
  }

  async submitAttempt(user: JwtPayload, attemptId: string, answers: SubmittedAnswer[]) {
    const { personId, firstName } = await this.getStudentContext(user);
    const attempt = await this.prisma.quizAttempt.findFirst({
      where: { id: attemptId, personId, institutionId: user.institutionId },
      include: { quiz: { include: { questions: true } } },
    });
    if (!attempt) throw new NotFoundException({ code: 'ATTEMPT_NOT_FOUND', message: 'Attempt not found' });
    if (attempt.status !== 'IN_PROGRESS') {
      throw new BadRequestException({ code: 'ALREADY_SUBMITTED', message: 'Attempt already submitted' });
    }

    const questionById = new Map(attempt.quiz.questions.map((q) => [q.id, q]));
    const answerByQuestion = new Map(answers.map((a) => [a.questionId, a]));

    // 1) Grade MCQs deterministically; collect short answers for one batched LLM call
    type GradedRow = {
      questionId: string;
      selectedOptionKey?: string;
      answerText?: string;
      isCorrect: boolean | null;
      marksAwarded: number;
      aiFeedback?: string;
      aiConfidence?: number;
      gradedBy: 'AUTO' | 'LLM';
      processMeta?: { timeMs?: number; answerChanges?: number };
    };
    const rows: GradedRow[] = [];
    const toLlmGrade: { question: (typeof attempt.quiz.questions)[0]; answerText: string }[] = [];

    for (const q of attempt.quiz.questions) {
      const a = answerByQuestion.get(q.id);
      const processMeta = a ? { timeMs: a.timeMs, answerChanges: a.answerChanges } : undefined;
      if (q.type === 'MCQ') {
        const correct = !!a?.selectedOptionKey && a.selectedOptionKey === q.correctOptionKey;
        rows.push({
          questionId: q.id,
          selectedOptionKey: a?.selectedOptionKey,
          isCorrect: correct,
          marksAwarded: correct ? Number(q.marks) : 0,
          gradedBy: 'AUTO',
          processMeta,
        });
      } else {
        const text = a?.answerText?.trim() || '';
        if (!text) {
          rows.push({
            questionId: q.id,
            answerText: '',
            isCorrect: false,
            marksAwarded: 0,
            aiFeedback: 'Not answered.',
            gradedBy: 'AUTO',
            processMeta,
          });
        } else {
          rows.push({
            questionId: q.id,
            answerText: text,
            isCorrect: null,
            marksAwarded: 0, // filled below
            gradedBy: 'LLM',
            processMeta,
          });
          toLlmGrade.push({ question: q, answerText: text });
        }
      }
    }

    // 2) One batched LLM grading call for all short answers
    if (toLlmGrade.length > 0) {
      const gradingPrompt = `You are grading a Grade ${attempt.quiz.grade} student's short answers for a ${attempt.quiz.topic} quiz. Grade fairly for a middle-school child: reward correct ideas even with imperfect wording, be encouraging but honest in feedback (2-3 sentences, speak to the student directly).

For each item: award marks between 0 and the max, give feedback, and a confidence 0-1 in your own grading.

Items:
${toLlmGrade
  .map(
    (t, i) => `${i + 1}. questionId: "${t.question.id}"
Question: ${t.question.prompt}
Marking rubric (full marks requires): ${t.question.modelAnswer}
Max marks: ${Number(t.question.marks)}
Student's answer: ${t.answerText}`,
  )
  .join('\n\n')}

Return JSON: {"grades":[{"questionId","marksAwarded","feedback","confidence"}]}`;

      const graded = await this.llm.completeJson({
        user,
        feature: 'quiz.grade',
        promptVersion: 'v1',
        maxTokens: 2000,
        messages: [{ role: 'user', content: gradingPrompt }],
        schema: GradingSchema,
      });

      for (const g of graded.grades) {
        const row = rows.find((r) => r.questionId === g.questionId && r.gradedBy === 'LLM');
        const q = questionById.get(g.questionId);
        if (!row || !q) continue;
        const max = Number(q.marks);
        row.marksAwarded = Math.min(Math.max(g.marksAwarded, 0), max);
        row.isCorrect = row.marksAwarded >= max * 0.5;
        row.aiFeedback = g.feedback;
        row.aiConfidence = Math.min(Math.max(g.confidence, 0), 1);
      }
    }

    const marksObtained = rows.reduce((s, r) => s + r.marksAwarded, 0);

    // 3) Bloom summary for the HDG event + student feedback strip
    const bloomStats: Record<string, { correct: number; total: number }> = {};
    for (const q of attempt.quiz.questions) {
      const row = rows.find((r) => r.questionId === q.id);
      bloomStats[q.bloomLevel] ??= { correct: 0, total: 0 };
      bloomStats[q.bloomLevel].total += 1;
      if (row?.isCorrect) bloomStats[q.bloomLevel].correct += 1;
    }
    const bloomParts = Object.entries(bloomStats).map(
      ([level, s]) => `${level.toLowerCase()} ${s.correct}/${s.total}`,
    );
    const sorted = Object.entries(bloomStats)
      .filter(([, s]) => s.total > 0)
      .sort((a, b) => b[1].correct / b[1].total - a[1].correct / a[1].total);
    const strongest = sorted[0]?.[0]?.toLowerCase();
    const weakest = sorted.length > 1 ? sorted[sorted.length - 1][0].toLowerCase() : undefined;
    let summary = `Scored ${marksObtained}/${Number(attempt.quiz.totalMarks)} on "${attempt.quiz.title}"`;
    if (strongest && weakest && strongest !== weakest) {
      summary += ` — strong at ${strongest}, working on ${weakest}`;
    }
    if (summary.length > 200) summary = `${summary.slice(0, 197)}...`;

    // 4) Transaction: responses + attempt + MarkRecord + HDG event (observations pattern)
    const now = new Date();
    const result = await this.prisma.$transaction(async (tx) => {
      for (const r of rows) {
        await tx.quizResponse.create({
          data: {
            attemptId: attempt.id,
            questionId: r.questionId,
            selectedOptionKey: r.selectedOptionKey,
            answerText: r.answerText,
            isCorrect: r.isCorrect,
            marksAwarded: r.marksAwarded,
            aiFeedback: r.aiFeedback,
            aiConfidence: r.aiConfidence,
            gradedBy: r.gradedBy,
            processMeta: r.processMeta ?? undefined,
          },
        });
      }
      const markRecord = await tx.markRecord.create({
        data: {
          institutionId: user.institutionId,
          personId,
          assessmentId: attempt.quizId,
          subjectId: attempt.quiz.subjectId,
          label: attempt.quiz.title,
          marksObtained,
          marksTotal: attempt.quiz.totalMarks,
          date: now,
        },
      });
      const updated = await tx.quizAttempt.update({
        where: { id: attempt.id },
        data: {
          status: 'GRADED',
          submittedAt: now,
          gradedAt: now,
          marksObtained,
          markRecordId: markRecord.id,
        },
      });
      await tx.developmentEvent.create({
        data: {
          institutionId: user.institutionId,
          personId,
          type: 'QUIZ_COMPLETED',
          sourceModule: 'practice',
          refTable: 'QuizAttempt',
          refId: attempt.id,
          dimensions: ['ACADEMIC_MASTERY'],
          summary,
          occurredAt: now,
        },
      });
      return updated;
    });

    // Refresh the Learner Self-Map with the new performance data (never blocks grading)
    void this.selfMap.rebuild(user, personId);

    return this.attemptResult(user, result.id, { firstName, bloomParts });
  }

  /** Graded result for the student: per-question feedback + correct answers (post-submit only). */
  async attemptResult(
    user: JwtPayload,
    attemptId: string,
    extras?: { firstName?: string; bloomParts?: string[] },
  ) {
    const isStudent = user.role === 'STUDENT';
    const attempt = await this.prisma.quizAttempt.findFirst({
      where: {
        id: attemptId,
        institutionId: user.institutionId,
        ...(isStudent ? { personId: (await this.getStudentContext(user)).personId } : {}),
      },
      include: {
        quiz: { include: { questions: { orderBy: { orderIndex: 'asc' } } } },
        responses: true,
      },
    });
    if (!attempt) throw new NotFoundException({ code: 'ATTEMPT_NOT_FOUND', message: 'Attempt not found' });
    if (attempt.status !== 'GRADED') {
      throw new BadRequestException({ code: 'NOT_GRADED', message: 'Attempt not graded yet' });
    }

    const responseByQuestion = new Map(attempt.responses.map((r) => [r.questionId, r]));

    // Deterministic Bloom strip
    const bloomStats: Record<string, { correct: number; total: number }> = {};
    for (const q of attempt.quiz.questions) {
      const r = responseByQuestion.get(q.id);
      bloomStats[q.bloomLevel] ??= { correct: 0, total: 0 };
      bloomStats[q.bloomLevel].total += 1;
      if (r?.isCorrect) bloomStats[q.bloomLevel].correct += 1;
    }

    return {
      attemptId: attempt.id,
      quizTitle: attempt.quiz.title,
      topic: attempt.quiz.topic,
      marksObtained: Number(attempt.marksObtained),
      totalMarks: Number(attempt.quiz.totalMarks),
      bloomStrip: Object.entries(bloomStats).map(([level, s]) => ({
        level,
        correct: s.correct,
        total: s.total,
      })),
      questions: attempt.quiz.questions.map((q) => {
        const r = responseByQuestion.get(q.id);
        return {
          id: q.id,
          prompt: q.prompt,
          type: q.type,
          options: q.options,
          bloomLevel: q.bloomLevel,
          marks: Number(q.marks),
          yourAnswer: q.type === 'MCQ' ? r?.selectedOptionKey : r?.answerText,
          correctOptionKey: q.correctOptionKey, // visible post-grading as the feedback loop
          modelAnswer: q.modelAnswer,
          isCorrect: r?.isCorrect ?? false,
          marksAwarded: r ? Number(r.marksAwarded) : 0,
          feedback: r?.aiFeedback,
        };
      }),
    };
  }

  // ---------- Teacher: results & override ----------

  async resultsForTeacher(user: JwtPayload, quizId: string) {
    const quiz = await this.getForTeacher(user, quizId);
    const attempts = await this.prisma.quizAttempt.findMany({
      where: { quizId, institutionId: user.institutionId, status: 'GRADED' },
      include: { responses: true },
      orderBy: { gradedAt: 'desc' },
    });
    const personIds = attempts.map((a) => a.personId);
    const persons = personIds.length
      ? await this.prisma.person.findMany({
          where: { id: { in: personIds } },
          select: { id: true, firstName: true, lastName: true },
        })
      : [];
    const personById = new Map(persons.map((p) => [p.id, `${p.firstName} ${p.lastName}`]));

    return {
      quiz: { id: quiz.id, title: quiz.title, totalMarks: Number(quiz.totalMarks) },
      attempts: attempts.map((a) => ({
        attemptId: a.id,
        studentName: personById.get(a.personId) || '?',
        marksObtained: Number(a.marksObtained),
        gradedAt: a.gradedAt,
        lowConfidence: a.responses
          .filter((r) => r.gradedBy === 'LLM' && r.aiConfidence !== null && Number(r.aiConfidence) < 0.6 && !r.teacherOverrideAt)
          .map((r) => ({
            responseId: r.id,
            questionId: r.questionId,
            answerText: r.answerText,
            marksAwarded: Number(r.marksAwarded),
            aiConfidence: Number(r.aiConfidence),
            feedback: r.aiFeedback,
          })),
      })),
    };
  }

  /** Teacher overrides an LLM grade; recomputes attempt total + MarkRecord. */
  async overrideResponse(user: JwtPayload, responseId: string, marksAwarded: number) {
    const response = await this.prisma.quizResponse.findFirst({
      where: { id: responseId, attempt: { institutionId: user.institutionId } },
      include: { question: true, attempt: true },
    });
    if (!response) throw new NotFoundException({ code: 'RESPONSE_NOT_FOUND', message: 'Not found' });
    const max = Number(response.question.marks);
    const clamped = Math.min(Math.max(marksAwarded, 0), max);

    return this.prisma.$transaction(async (tx) => {
      await tx.quizResponse.update({
        where: { id: responseId },
        data: {
          marksAwarded: clamped,
          isCorrect: clamped >= max * 0.5,
          gradedBy: 'TEACHER',
          teacherOverrideAt: new Date(),
        },
      });
      const all = await tx.quizResponse.findMany({ where: { attemptId: response.attemptId } });
      const total = all.reduce((s, r) => s + Number(r.marksAwarded ?? 0), 0);
      const attempt = await tx.quizAttempt.update({
        where: { id: response.attemptId },
        data: { marksObtained: total },
      });
      if (attempt.markRecordId) {
        await tx.markRecord.update({
          where: { id: attempt.markRecordId },
          data: { marksObtained: total },
        });
      }
      return { responseId, marksAwarded: clamped, attemptTotal: total };
    });
  }
}
