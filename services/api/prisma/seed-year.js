/**
 * Full-academic-year synthetic data for the demo school (100 students).
 * Simulates July 2025 → now: quizzes w/ ability-curve results + process
 * telemetry, observations, reflections, companion chats, study plans,
 * term reports, extraction runs + development signals (approved/proposed/
 * dismissed), self-maps, full timetables, announcements.
 *
 * Pure templates — NO LLM calls. Bulk createMany with pre-generated UUIDs.
 * Idempotent guard: aborts if a year seed marker run exists.
 * Run: node prisma/seed-year.js   (~1-3 min)
 */
const { PrismaClient } = require('@prisma/client');
const { randomUUID } = require('crypto');
const prisma = new PrismaClient();

// ---------- helpers ----------
const rand = (arr) => arr[Math.floor(Math.random() * arr.length)];
const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const chance = (p) => Math.random() < p;
const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
const uuid = () => randomUUID();

const YEAR_START = new Date('2025-07-15T04:00:00Z');
const NOW = new Date();
const YEAR_MS = NOW.getTime() - YEAR_START.getTime();
/** a date at progress p (0..1) through the year, on a school-day-ish hour */
function atProgress(p, jitterDays = 3) {
  const t = YEAR_START.getTime() + YEAR_MS * p + randInt(-jitterDays, jitterDays) * 86400000;
  const d = new Date(clamp(t, YEAR_START.getTime(), NOW.getTime() - 3600000));
  d.setUTCHours(randInt(3, 11), randInt(0, 59), 0, 0); // 8:30am-5pm IST
  return d;
}

// ---------- content banks ----------
const SUBJECT_TOPICS = {
  Mathematics: ['Fractions and Decimals', 'Integers', 'Algebraic Expressions', 'Geometry Basics', 'Perimeter and Area', 'Data Handling', 'Ratio and Proportion', 'Linear Equations'],
  Science: ['Nutrition in Plants', 'Heat and Temperature', 'Acids and Bases', 'Electric Current', 'Light and Reflection', 'Motion and Time', 'Water Cycle', 'Respiration'],
  English: ['Reading Comprehension', 'Grammar: Tenses', 'Story Writing', 'Poetry Analysis', 'Letter Writing', 'Active and Passive Voice'],
};
const SUBJECTS = Object.keys(SUBJECT_TOPICS);

const BLOOMS = ['REMEMBER', 'UNDERSTAND', 'APPLY', 'ANALYZE', 'EVALUATE', 'CREATE'];
const BLOOM_REASONING = {
  REMEMBER: 'recall', UNDERSTAND: 'comprehension', APPLY: 'application',
  ANALYZE: 'analysis', EVALUATE: 'analysis', CREATE: 'application',
};
const BLOOM_MARKS = { REMEMBER: 1, UNDERSTAND: 1, APPLY: 2, ANALYZE: 2, EVALUATE: 3, CREATE: 3 };
// how much harder each level is vs base ability
const BLOOM_DIFFICULTY = { REMEMBER: -0.15, UNDERSTAND: -0.08, APPLY: 0.02, ANALYZE: 0.1, EVALUATE: 0.16, CREATE: 0.18 };

const MCQ_TEMPLATES = [
  (t) => `Which of the following statements about ${t.toLowerCase()} is correct?`,
  (t) => `A question from today's lesson: what is the key idea behind ${t.toLowerCase()}?`,
  (t) => `Pick the correct answer related to ${t.toLowerCase()}.`,
  (t) => `In the context of ${t.toLowerCase()}, which option is true?`,
];
const SA_TEMPLATES = [
  (t) => `Explain in your own words one important concept from ${t.toLowerCase()}, with an example.`,
  (t) => `Solve and show your working: a problem on ${t.toLowerCase()}.`,
  (t) => `Why does this happen? Give a short reason connected to ${t.toLowerCase()}.`,
];
const OPTION_SETS = [
  ['Only statement A is true', 'Only statement B is true', 'Both A and B are true', 'Neither is true'],
  ['12', '15', '18', '21'],
  ['It increases', 'It decreases', 'It stays the same', 'It becomes zero'],
  ['The first step', 'The second step', 'The third step', 'The final step'],
];

const OBSERVATION_TEMPLATES = [
  ['{n} asked three thoughtful questions about {t} and stayed back to discuss more.', ['curiosity']],
  ['{n} organised their group during the {t} activity and made sure everyone had a task.', ['leadership', 'teamwork']],
  ['{n} struggled with {t} at first but kept trying different approaches until it worked.', ['resilience']],
  ['{n} helped a classmate understand {t} patiently after finishing their own work.', ['empathy', 'communication']],
  ['{n} presented their {t} project confidently and answered questions clearly.', ['communication']],
  ['{n} came up with an unusual and clever approach to the {t} problem.', ['creativity']],
  ['{n} was distracted during {t} class and needed reminders to focus.', ['discipline']],
  ['{n} worked very well in the {t} pair task, sharing and listening.', ['teamwork']],
  ['{n} showed real improvement in {t} after feedback last week.', ['resilience', 'discipline']],
  ['{n} volunteered to explain {t} on the board and did it step by step.', ['communication', 'leadership']],
];
const REFLECTION_TEXTS = [
  'Today I learned about {t}. It was confusing at first but I think I understand it now.',
  'I helped my friend with {t} today and it made me feel good.',
  'The {t} class was really interesting, I want to learn more about it.',
  'I found {t} hard today. I will ask my teacher tomorrow.',
  'I am proud that I finished my {t} homework without help.',
  'I want to get better at {t} this week. I will practice every day.',
  'I made a silly mistake in {t} but I checked my work and fixed it myself.',
  'Group work in {t} was fun, we finished faster because we divided the parts.',
];
const CHAT_QUESTIONS = [
  'How do I solve problems on {t}?', 'Can you explain {t} in a simple way?',
  'Why is {t} important?', 'I did not understand {t} in class today, can you help?',
  'Give me a hint for a {t} question please', 'What is the difference between the two types in {t}?',
];
const CHAT_REPLIES = [
  "Good question! Let's break {t} down into small steps. First, tell me what you already know about it?",
  "Great that you're asking! Think about {t} like this: start with the simplest case. What happens first?",
  "Let's work through {t} together. Here's a hint: look at what stays the same. What do you notice?",
];

const SIGNAL_BANK = {
  ACADEMIC_MASTERY: [
    ['shows growing ability to apply {t} concepts to new problem types', "Bloom's taxonomy (Apply)"],
    ['shows consistent accuracy when working with {t} fundamentals', "Bloom's taxonomy (Understand)"],
  ],
  COMMUNICATION: [
    ['shows growing clarity when explaining reasoning in written answers', 'Vygotsky (language & thought)'],
    ['shows emerging confidence presenting ideas to the class', 'social learning'],
  ],
  CRITICAL_THINKING: [
    ['shows emerging ability to compare approaches before choosing one', "Bloom's taxonomy (Analyze)"],
    ['shows growing persistence on multi-step problems', 'metacognition'],
  ],
  CREATIVITY: [['shows emerging willingness to try unusual approaches to problems', 'divergent thinking']],
  LEADERSHIP_COLLABORATION: [
    ['shows consistent initiative organising group work', 'Vygotsky ZPD (peer scaffolding)'],
    ['shows growing skill at including quieter classmates in tasks', 'social learning'],
  ],
  SELF_DIRECTED_LEARNING: [
    ['shows growing use of self-correction while practising', 'metacognition'],
    ['shows emerging habit of reflecting on what was hard and why', 'metacognition'],
    ['shows consistent effort to retry after mistakes', 'growth mindset (Dweck)'],
  ],
  PURPOSE_CHARACTER: [['shows emerging sense of responsibility when helping peers', 'self-determination theory']],
};

const PATTERN_BANK = {
  rusher: ['tends to answer quickly and sometimes misses details on a second read', 'moves fast through familiar question types'],
  deliberate: ['takes time on each question and often revises before submitting', 'shows careful step-by-step working in written answers'],
  steady: ['works at an even pace across question types', 'keeps a steady practice routine'],
  helpseeker: ['asks the companion focused questions when stuck', 'seeks help early rather than staying blocked'],
};

const ANNOUNCEMENTS = [
  ['School reopens after summer break', 'Welcome back! Classes resume Monday 8:00 AM. Please bring your ID cards.', [], 0.0],
  ['Unit Test 1 schedule', 'Unit Test 1 will run next week during regular periods. Timetables on the notice board.', [], 0.12],
  ['Independence Day celebration', 'Flag hoisting at 8 AM followed by cultural programmes. Parents are welcome.', [], 0.08],
  ['PTM — Term 1', 'Parent-teacher meetings this Saturday, 9 AM to 1 PM. Please book your slot with the class teacher.', ['PARENT', 'TEACHER'], 0.2],
  ['Science exhibition', 'Grade 6-8 science exhibition on Friday. Students may bring one project per group.', ['STUDENT', 'TEACHER'], 0.3],
  ['Diwali break', 'School closed for Diwali break. Happy holidays to all families!', [], 0.35],
  ['Sports day heats', 'Selection heats for annual sports day start Monday during games periods.', ['STUDENT'], 0.45],
  ['Term 2 reports shared', 'Term 2 progress reports are now available in the parent portal.', ['PARENT'], 0.55],
  ['Annual day auditions', 'Auditions for the annual day programme begin next week. Sign up with your class teacher.', ['STUDENT'], 0.62],
  ['PTM — Term 2', 'Parent-teacher meetings this Saturday. Your child\'s growth profile will be discussed.', ['PARENT', 'TEACHER'], 0.68],
  ['Board decoration competition', 'Inter-class notice board competition on Friday. Theme: Science in Daily Life.', ['STUDENT'], 0.75],
  ['Summer timings', 'From Monday, school follows summer timings: 7:30 AM to 1:30 PM.', [], 0.85],
  ['Final exams schedule', 'Final examinations begin in two weeks. Revision timetables shared in class.', [], 0.9],
  ['PTM — Term 3', 'End-of-year parent-teacher meetings this Saturday. Growth profiles and next-year guidance.', ['PARENT', 'TEACHER'], 0.96],
];

async function main() {
  const anchor = await prisma.user.findFirst({ where: { email: 'teacher1@demo.school' } });
  if (!anchor) throw new Error('Run seed-synthetic.js first (teacher1@demo.school not found)');
  const institutionId = anchor.institutionId;

  // idempotency guard
  const marker = await prisma.extractionRun.findFirst({
    where: { institutionId, trigger: 'YEAR_SEED' },
  });
  if (marker) {
    console.log('Year seed already applied (YEAR_SEED marker found). Aborting.');
    return;
  }

  console.log('Loading school...');
  const [classes, teachers, adminUser, principalUser] = await Promise.all([
    prisma.classGroup.findMany({
      where: { institutionId, deletedAt: null },
      include: { students: { where: { deletedAt: null }, include: { person: true } } },
    }),
    prisma.user.findMany({ where: { institutionId, role: 'TEACHER', deletedAt: null, email: { contains: 'demo.school' } } }),
    prisma.user.findFirst({ where: { institutionId, role: 'ADMIN' } }),
    prisma.user.findFirst({ where: { institutionId, role: 'PRINCIPAL' } }),
  ]);

  // subjects find-or-create
  const subjects = {};
  for (const name of SUBJECTS) {
    let s = await prisma.subject.findFirst({ where: { institutionId, name, deletedAt: null } });
    if (!s) s = await prisma.subject.create({ data: { institutionId, name } });
    subjects[name] = s.id;
  }

  // ---------- student personas ----------
  const students = [];
  for (const c of classes) {
    for (const sp of c.students) {
      const persona = rand(['rusher', 'deliberate', 'steady', 'steady', 'helpseeker']);
      students.push({
        personId: sp.personId,
        firstName: sp.person.firstName,
        lastName: sp.person.lastName,
        classGroupId: c.id,
        className: c.name,
        grade: c.grade ?? 7,
        base: clamp(0.62 + (Math.random() - 0.5) * 0.35, 0.3, 0.92),
        growth: 0.06 + Math.random() * 0.12, // improvement over the year
        persona,
        subjectAffinity: Object.fromEntries(SUBJECTS.map((s) => [s, (Math.random() - 0.5) * 0.16])),
        chatty: chance(0.4),
        reflective: chance(0.55),
      });
    }
  }
  // pick special cohorts for at-risk realism
  const disciplineCases = students.slice().sort(() => Math.random() - 0.5).slice(0, 8);
  const invisibleKids = students.filter((s) => !disciplineCases.includes(s)).sort(() => Math.random() - 0.5).slice(0, 6);
  console.log(`${students.length} students across ${classes.length} classes, ${teachers.length} teachers`);

  // ---------- 1. full timetables ----------
  console.log('Timetables...');
  const existingSlots = await prisma.timetableSlot.findMany({ where: { institutionId } });
  const slotKey = (c, d, p) => `${c}|${d}|${p}`;
  const taken = new Set(existingSlots.map((s) => slotKey(s.classGroupId, s.dayOfWeek, s.periodNo)));
  const ttRows = [];
  const ttSubjects = [...SUBJECTS, 'Social Studies', 'Hindi', 'Computer', 'PE', 'Art'];
  for (const c of classes) {
    for (let day = 1; day <= 6; day++) {
      for (let period = 1; period <= 6; period++) {
        if (taken.has(slotKey(c.id, day, period))) continue;
        ttRows.push({
          id: uuid(), institutionId, classGroupId: c.id, dayOfWeek: day, periodNo: period,
          subject: ttSubjects[(day + period + (c.grade ?? 0)) % ttSubjects.length],
          teacherId: teachers[(day * period + (c.grade ?? 0)) % teachers.length].id,
          updatedAt: new Date(),
        });
      }
    }
  }
  if (ttRows.length) await prisma.timetableSlot.createMany({ data: ttRows });

  // ---------- 2. quizzes + attempts (the big one) ----------
  console.log('Quizzes + attempts (ability curves + telemetry)...');
  const quizRows = [], questionRows = [], attemptRows = [], responseRows = [], markRows = [], eventRows = [];
  const MONTHS = 10;
  const perStudentBloom = new Map(); // personId -> {LEVEL:{correct,total}}
  const perStudentReasoning = new Map();
  const perStudentProcess = new Map(); // {timeSum,timeN,chSum,chN,attempts}

  for (const c of classes) {
    for (let m = 0; m < MONTHS; m++) {
      const progress = (m + 0.5) / MONTHS;
      // two quizzes per class-month, rotating subjects
      for (let q = 0; q < 2; q++) {
        const subjectName = SUBJECTS[(m * 2 + q) % SUBJECTS.length];
        const topic = SUBJECT_TOPICS[subjectName][(m + q + (c.grade ?? 0)) % SUBJECT_TOPICS[subjectName].length];
        const teacher = teachers[(m + q + (c.grade ?? 0)) % teachers.length];
        const quizId = uuid();
        const publishedAt = atProgress(progress);

        // 6 questions: 4 MCQ + 2 SA across >=4 bloom levels
        const blooms = ['REMEMBER', 'UNDERSTAND', 'APPLY', 'ANALYZE', rand(['APPLY', 'ANALYZE']), rand(['EVALUATE', 'CREATE'])];
        const qIds = [];
        let totalMarks = 0;
        blooms.forEach((bloom, i) => {
          const isMcq = i < 4;
          const qid = uuid();
          qIds.push({ qid, bloom, isMcq });
          totalMarks += BLOOM_MARKS[bloom];
          questionRows.push({
            id: qid, quizId, orderIndex: i, type: isMcq ? 'MCQ' : 'SHORT_ANSWER',
            prompt: (isMcq ? rand(MCQ_TEMPLATES) : rand(SA_TEMPLATES))(topic),
            options: isMcq ? rand(OPTION_SETS).map((label, j) => ({ key: 'abcd'[j], label })) : null,
            correctOptionKey: isMcq ? rand(['a', 'b', 'c', 'd']) : null,
            modelAnswer: isMcq ? null : `A complete answer names the key idea of ${topic.toLowerCase()} and shows one worked example or reason.`,
            marks: BLOOM_MARKS[bloom], bloomLevel: bloom, reasoningType: BLOOM_REASONING[bloom],
            learningOutcome: `understands ${topic.toLowerCase()}`,
          });
        });

        quizRows.push({
          id: quizId, institutionId, teacherId: teacher.id, classGroupId: c.id,
          subjectId: subjects[subjectName], title: `${subjectName}: ${topic} — Practice ${m + 1}.${q + 1}`,
          topic, grade: c.grade ?? 7, status: 'PUBLISHED', totalMarks,
          publishedAt, createdAt: publishedAt, updatedAt: publishedAt,
        });

        // attempts: ~75% of the class
        const classStudents = students.filter((s) => s.classGroupId === c.id);
        for (const st of classStudents) {
          if (!chance(0.75)) continue;
          const attemptId = uuid();
          const when = new Date(publishedAt.getTime() + randInt(1, 5) * 86400000);
          if (when > NOW) continue;
          let obtained = 0;
          const bloomAgg = perStudentBloom.get(st.personId) ?? {};
          const reasonAgg = perStudentReasoning.get(st.personId) ?? {};
          const proc = perStudentProcess.get(st.personId) ?? { timeSum: 0, timeN: 0, chSum: 0, chN: 0, attempts: 0 };

          for (const { qid, bloom, isMcq } of qIds) {
            const ability = clamp(
              st.base + st.growth * progress + st.subjectAffinity[subjectName]
                - BLOOM_DIFFICULTY[bloom]
                + (st.persona === 'rusher' && (bloom === 'ANALYZE' || bloom === 'EVALUATE') ? -0.08 : 0)
                + (Math.random() - 0.5) * 0.2,
              0.03, 0.97,
            );
            const correct = chance(ability);
            const marks = BLOOM_MARKS[bloom];
            const awarded = correct ? marks : isMcq ? 0 : chance(0.5) ? Math.round(marks / 2) : 0;
            obtained += awarded;
            const timeMs =
              st.persona === 'rusher' ? randInt(15000, 55000)
              : st.persona === 'deliberate' ? randInt(70000, 180000)
              : randInt(40000, 110000);
            const answerChanges = st.persona === 'deliberate' ? randInt(1, 5) : st.persona === 'rusher' ? randInt(0, 1) : randInt(0, 3);
            proc.timeSum += timeMs; proc.timeN += 1; proc.chSum += answerChanges; proc.chN += 1;

            bloomAgg[bloom] = bloomAgg[bloom] || { correct: 0, total: 0 };
            bloomAgg[bloom].total += 1; if (awarded >= marks * 0.5) bloomAgg[bloom].correct += 1;
            const rt = BLOOM_REASONING[bloom];
            reasonAgg[rt] = reasonAgg[rt] || { correct: 0, total: 0 };
            reasonAgg[rt].total += 1; if (awarded >= marks * 0.5) reasonAgg[rt].correct += 1;

            responseRows.push({
              id: uuid(), attemptId, questionId: qid,
              selectedOptionKey: isMcq ? (correct ? null : rand(['a', 'b', 'c', 'd'])) : null, // fixed below for correct
              answerText: isMcq ? null : correct
                ? `The main idea of ${topic.toLowerCase()} is... (worked answer with steps)`
                : `I think it is because of ${topic.toLowerCase()} but I am not fully sure.`,
              isCorrect: awarded >= marks * 0.5, marksAwarded: awarded,
              aiFeedback: isMcq ? null : correct ? 'Well explained — your example makes the idea clear.' : 'Good attempt! Revisit the key definition and try one worked example.',
              aiConfidence: isMcq ? null : 0.75 + Math.random() * 0.2,
              gradedBy: isMcq ? 'AUTO' : 'LLM',
              processMeta: { timeMs, answerChanges },
            });
          }
          proc.attempts += 1;
          perStudentBloom.set(st.personId, bloomAgg);
          perStudentReasoning.set(st.personId, reasonAgg);
          perStudentProcess.set(st.personId, proc);

          const markId = uuid();
          markRows.push({
            id: markId, institutionId, personId: st.personId, assessmentId: quizId,
            subjectId: subjects[subjectName], label: `${subjectName}: ${topic} — Practice ${m + 1}.${q + 1}`,
            marksObtained: obtained, marksTotal: totalMarks, date: when, updatedAt: when,
          });
          attemptRows.push({
            id: attemptId, institutionId, quizId, personId: st.personId, status: 'GRADED',
            startedAt: when, submittedAt: when, gradedAt: when, marksObtained: obtained, markRecordId: markId,
          });
          eventRows.push({
            id: uuid(), institutionId, personId: st.personId, type: 'QUIZ_COMPLETED', sourceModule: 'practice',
            refTable: 'QuizAttempt', refId: attemptId, dimensions: ['ACADEMIC_MASTERY'],
            summary: `Scored ${obtained}/${totalMarks} on "${subjectName}: ${topic}"`.slice(0, 200), occurredAt: when,
          });
        }
      }
    }
  }
  // fix MCQ correct selections (selectedOptionKey should equal correct key when correct)
  const correctByQ = new Map(questionRows.filter((q) => q.type === 'MCQ').map((q) => [q.id, q.correctOptionKey]));
  for (const r of responseRows) {
    const ck = correctByQ.get(r.questionId);
    if (ck && r.isCorrect) r.selectedOptionKey = ck;
    if (ck && !r.isCorrect && (!r.selectedOptionKey || r.selectedOptionKey === ck)) {
      r.selectedOptionKey = 'abcd'.split('').find((k) => k !== ck);
    }
  }

  await prisma.quiz.createMany({ data: quizRows });
  await prisma.quizQuestion.createMany({ data: questionRows });
  await prisma.quizAttempt.createMany({ data: attemptRows });
  for (let i = 0; i < responseRows.length; i += 2000) {
    await prisma.quizResponse.createMany({ data: responseRows.slice(i, i + 2000) });
  }
  await prisma.markRecord.createMany({ data: markRows });
  console.log(`  ${quizRows.length} quizzes, ${attemptRows.length} attempts, ${responseRows.length} responses`);

  // ---------- 3. observations across the year ----------
  console.log('Observations...');
  const obsRows = [];
  const allTopics = SUBJECTS.flatMap((s) => SUBJECT_TOPICS[s]);
  for (const st of students) {
    const n = invisibleKids.includes(st) ? randInt(2, 4) : randInt(8, 16);
    for (let i = 0; i < n; i++) {
      // invisible kids: nothing recent (older than 60 days)
      const p = invisibleKids.includes(st) ? Math.random() * 0.75 : Math.random();
      const [tpl, tags] = rand(OBSERVATION_TEMPLATES);
      const when = atProgress(p);
      const text = tpl.replace('{n}', st.firstName).replace('{t}', rand(allTopics).toLowerCase());
      const oid = uuid();
      obsRows.push({
        obs: { id: oid, institutionId, personId: st.personId, teacherId: rand(teachers).id, text, tags, createdAt: when, updatedAt: when },
        ev: { id: uuid(), institutionId, personId: st.personId, type: 'OBSERVATION', sourceModule: 'teacher-copilot', refTable: 'ObservationNote', refId: oid, dimensions: tags, summary: text.slice(0, 200), occurredAt: when },
      });
    }
  }
  // discipline-heavy recent patterns for the at-risk panel
  for (const st of disciplineCases) {
    for (let i = 0; i < randInt(2, 4); i++) {
      const when = new Date(NOW.getTime() - randInt(1, 25) * 86400000);
      const text = `${st.firstName} was distracted during class and disturbed nearby students; needed redirection.`;
      const oid = uuid();
      obsRows.push({
        obs: { id: oid, institutionId, personId: st.personId, teacherId: rand(teachers).id, text, tags: ['discipline'], createdAt: when, updatedAt: when },
        ev: { id: uuid(), institutionId, personId: st.personId, type: 'OBSERVATION', sourceModule: 'teacher-copilot', refTable: 'ObservationNote', refId: oid, dimensions: ['discipline'], summary: text.slice(0, 200), occurredAt: when },
      });
    }
  }
  await prisma.observationNote.createMany({ data: obsRows.map((r) => r.obs) });
  eventRows.push(...obsRows.map((r) => r.ev));
  console.log(`  ${obsRows.length} observations`);

  // ---------- 4. reflections ----------
  console.log('Reflections...');
  const reflRows = [];
  for (const st of students.filter((s) => s.reflective)) {
    for (let i = 0; i < randInt(6, 14); i++) {
      const when = atProgress(Math.random());
      const text = rand(REFLECTION_TEXTS).replace('{t}', rand(allTopics).toLowerCase());
      const rid = uuid();
      reflRows.push({
        refl: { id: rid, institutionId, personId: st.personId, prompt: 'What is one thing you learned today?', text, createdAt: when },
        ev: { id: uuid(), institutionId, personId: st.personId, type: 'REFLECTION', sourceModule: 'student-companion', refTable: 'Reflection', refId: rid, dimensions: ['self-awareness'], summary: text.slice(0, 200), occurredAt: when },
      });
    }
  }
  await prisma.reflection.createMany({ data: reflRows.map((r) => r.refl) });
  eventRows.push(...reflRows.map((r) => r.ev));
  console.log(`  ${reflRows.length} reflections`);

  // ---------- 5. companion chats + study plans ----------
  console.log('Companion sessions + study plans...');
  const studentUsers = await prisma.user.findMany({
    where: { institutionId, role: 'STUDENT', personId: { in: students.map((s) => s.personId) } },
    select: { id: true, personId: true },
  });
  const userByPerson = new Map(studentUsers.map((u) => [u.personId, u.id]));
  const sessionRows = [], messageRows = [], planRows = [];
  for (const st of students.filter((s) => s.chatty)) {
    const userId = userByPerson.get(st.personId);
    if (!userId) continue;
    for (let i = 0; i < randInt(2, 6); i++) {
      const when = atProgress(Math.random());
      const sid = uuid();
      const topic = rand(allTopics);
      sessionRows.push({ id: sid, institutionId, userId, agentId: 'student-companion-v1', channel: 'TEXT', startedAt: when, endedAt: new Date(when.getTime() + randInt(4, 15) * 60000) });
      const turns = randInt(1, 3);
      for (let t = 0; t < turns; t++) {
        const mWhen = new Date(when.getTime() + t * 120000);
        messageRows.push({ id: uuid(), sessionId: sid, role: 'user', content: rand(CHAT_QUESTIONS).replace('{t}', topic.toLowerCase()), createdAt: mWhen });
        messageRows.push({ id: uuid(), sessionId: sid, role: 'assistant', content: rand(CHAT_REPLIES).replace('{t}', topic.toLowerCase()), createdAt: new Date(mWhen.getTime() + 30000) });
      }
    }
    if (chance(0.5)) {
      const when = atProgress(Math.random());
      const topic = rand(allTopics);
      planRows.push({
        id: uuid(), institutionId, personId: st.personId, title: `${topic} test next week`,
        content: `**${st.firstName}'s 7-Day Study Plan**\n\n| Day | Task | Minutes |\n|---|---|---|\n| 1 | Revise ${topic.toLowerCase()} basics | 40 |\n| 2 | Practice 5 problems | 45 |\n| 3 | Review mistakes | 30 |\n| 4 | Lighter day: flashcards | 20 |\n| 5 | Mixed practice | 45 |\n| 6 | Self-test | 40 |\n| 7 | Final revision | 30 |\n\nTips: short breaks every 25 minutes; explain one idea aloud daily; sleep well before the test.`,
        createdAt: when,
      });
    }
  }
  await prisma.agentSession.createMany({ data: sessionRows });
  for (let i = 0; i < messageRows.length; i += 2000) {
    await prisma.agentMessage.createMany({ data: messageRows.slice(i, i + 2000) });
  }
  await prisma.studyPlan.createMany({ data: planRows });
  console.log(`  ${sessionRows.length} sessions, ${messageRows.length} messages, ${planRows.length} study plans`);

  // ---------- 6. term reports ----------
  console.log('Term reports...');
  const reportRows = [];
  for (const term of [{ p: 0.3, label: 'Term 1' }, { p: 0.62, label: 'Term 2' }, { p: 0.93, label: 'Term 3' }]) {
    for (const st of students) {
      if (!chance(0.6)) continue;
      const when = atProgress(term.p, 6);
      const rid = uuid();
      reportRows.push({
        rep: {
          id: rid, institutionId, personId: st.personId, teacherId: rand(teachers).id,
          title: `${term.label} Progress Report: ${st.firstName} ${st.lastName}`,
          content: `**Overview**\n${st.firstName} has settled well in Grade ${st.grade} this ${term.label.toLowerCase()} and participates ${st.persona === 'rusher' ? 'with great energy' : 'steadily'} in class.\n\n**Strengths we are seeing**\n- Engages with new topics and asks questions\n- ${st.persona === 'deliberate' ? 'Checks and revises work carefully' : 'Completes practice on time'}\n\n**Areas we are working on**\n- ${st.persona === 'rusher' ? 'Slowing down to read questions fully before answering' : 'Attempting harder analysis-level problems with confidence'}\n\n**How you can support at home**\n- Ask ${st.firstName} to explain one thing they learned each day\n- A fixed 30-minute quiet study time helps`,
          status: 'APPROVED', approvedAt: when, createdAt: new Date(when.getTime() - 2 * 86400000), updatedAt: when,
        },
        ev: { id: uuid(), institutionId, personId: st.personId, type: 'REPORT_APPROVED', sourceModule: 'teacher-copilot', refTable: 'ParentReport', refId: rid, dimensions: [], summary: `${term.label} progress report approved and shared with parents`, occurredAt: when },
      });
    }
  }
  await prisma.parentReport.createMany({ data: reportRows.map((r) => r.rep) });
  eventRows.push(...reportRows.map((r) => r.ev));
  console.log(`  ${reportRows.length} approved term reports`);

  // ---------- 7. extraction runs + development signals ----------
  console.log('Development signals...');
  const runRows = [], signalRows = [];
  const DIMS = Object.keys(SIGNAL_BANK);
  const obsByPerson = new Map();
  for (const r of obsRows) (obsByPerson.get(r.obs.personId) ?? obsByPerson.set(r.obs.personId, []).get(r.obs.personId)).push(r.obs);
  const reflByPerson = new Map();
  for (const r of reflRows) (reflByPerson.get(r.refl.personId) ?? reflByPerson.set(r.refl.personId, []).get(r.refl.personId)).push(r.refl);
  const attemptsByPerson = new Map();
  for (const a of attemptRows) (attemptsByPerson.get(a.personId) ?? attemptsByPerson.set(a.personId, []).get(a.personId)).push(a);

  const pickEvidence = (st) => {
    const pool = [];
    for (const o of (obsByPerson.get(st.personId) ?? []).slice(0, 6)) pool.push({ refTable: 'ObservationNote', refId: o.id, excerpt: o.text.slice(0, 160), occurredAt: o.createdAt });
    for (const r of (reflByPerson.get(st.personId) ?? []).slice(0, 4)) pool.push({ refTable: 'Reflection', refId: r.id, excerpt: r.text.slice(0, 160), occurredAt: r.createdAt });
    for (const a of (attemptsByPerson.get(st.personId) ?? []).slice(0, 4)) pool.push({ refTable: 'QuizAttempt', refId: a.id, excerpt: `Scored ${a.marksObtained} in graded practice`, occurredAt: a.gradedAt });
    return pool.sort(() => Math.random() - 0.5).slice(0, randInt(1, 2));
  };

  for (const st of students) {
    const termCount = chance(0.8) ? randInt(1, 3) : 0; // most students get some approved signals over the year
    const usedDims = new Set();
    for (let i = 0; i < termCount; i++) {
      const dim = rand(DIMS.filter((d) => !usedDims.has(d)) || DIMS);
      usedDims.add(dim);
      const [tpl, theory] = rand(SIGNAL_BANK[dim]);
      const when = atProgress(0.2 + Math.random() * 0.75);
      const evidence = pickEvidence(st);
      if (!evidence.length) continue;
      const runId = uuid();
      runRows.push({ id: runId, institutionId, personId: st.personId, trigger: 'SCHEDULED', status: 'DONE', inputsCount: randInt(4, 12), signalsProposed: 1, startedAt: new Date(when.getTime() - 3600000), finishedAt: when });
      const statement = tpl.replace('{t}', rand(allTopics).toLowerCase());
      const approved = chance(0.85);
      const sigId = uuid();
      const eventId = approved ? uuid() : null;
      signalRows.push({
        id: sigId, institutionId, personId: st.personId, dimensionCode: dim,
        statement, confidence: (0.45 + Math.random() * 0.4).toFixed(2), rationale: `Multiple recent items point the same way: ${evidence.map((e) => e.refTable).join(', ')} within the analysis window.`,
        theoryBasis: theory, evidence, extractorVersion: 'extractor-v1',
        windowStart: new Date(when.getTime() - 30 * 86400000), windowEnd: when,
        status: approved ? 'APPROVED' : 'DISMISSED',
        reviewedById: rand(teachers).id, reviewedAt: new Date(when.getTime() + randInt(1, 48) * 3600000),
        reviewNote: approved ? null : 'Not enough varied evidence yet',
        approvedEventId: eventId, createdAt: when,
      });
      if (approved) {
        eventRows.push({ id: eventId, institutionId, personId: st.personId, type: 'SIGNAL', sourceModule: 'intelligence', refTable: 'DevelopmentSignal', refId: sigId, dimensions: [dim], summary: statement.slice(0, 200), occurredAt: new Date(when.getTime() + randInt(1, 48) * 3600000) });
      }
    }
  }
  // fresh PROPOSED signals for the live review-queue demo (~25 students)
  for (const st of students.sort(() => Math.random() - 0.5).slice(0, 25)) {
    const dim = rand(DIMS);
    const [tpl, theory] = rand(SIGNAL_BANK[dim]);
    const evidence = pickEvidence(st);
    if (!evidence.length) continue;
    const when = new Date(NOW.getTime() - randInt(1, 5) * 86400000);
    signalRows.push({
      id: uuid(), institutionId, personId: st.personId, dimensionCode: dim,
      statement: tpl.replace('{t}', rand(allTopics).toLowerCase()),
      confidence: (0.4 + Math.random() * 0.4).toFixed(2),
      rationale: 'Recent activity in the analysis window supports this hypothesis.',
      theoryBasis: theory, evidence, extractorVersion: 'extractor-v1',
      windowStart: new Date(when.getTime() - 30 * 86400000), windowEnd: when,
      status: 'PROPOSED', createdAt: when,
    });
  }
  await prisma.extractionRun.createMany({ data: runRows });
  await prisma.developmentSignal.createMany({ data: signalRows });
  console.log(`  ${signalRows.length} signals (${signalRows.filter((s) => s.status === 'APPROVED').length} approved, ${signalRows.filter((s) => s.status === 'PROPOSED').length} proposed)`);

  // ---------- 8. events bulk insert ----------
  console.log('HDG events...');
  for (let i = 0; i < eventRows.length; i += 2000) {
    await prisma.developmentEvent.createMany({ data: eventRows.slice(i, i + 2000) });
  }
  console.log(`  ${eventRows.length} development events`);

  // ---------- 9. self-maps ----------
  console.log('Self-maps...');
  const CODE_STRENGTHS = { rusher: 'apply-level questions', deliberate: 'evaluate-level questions', steady: 'analysis reasoning', helpseeker: 'analysis reasoning' };
  for (const st of students) {
    const bloom = perStudentBloom.get(st.personId) ?? {};
    const reasoning = perStudentReasoning.get(st.personId) ?? {};
    const proc = perStudentProcess.get(st.personId) ?? { timeSum: 0, timeN: 0, chSum: 0, chN: 0, attempts: 0 };
    const approvedDims = signalRows.filter((s) => s.personId === st.personId && s.status === 'APPROVED').map((s) => s.dimensionCode);
    const weakest = Object.entries(bloom).filter(([, v]) => v.total >= 4).sort((a, b) => a[1].correct / a[1].total - b[1].correct / b[1].total)[0];
    await prisma.learnerSelfMap.upsert({
      where: { personId: st.personId },
      update: {},
      create: {
        institutionId, personId: st.personId,
        bloomProfile: bloom, reasoningProfile: reasoning,
        processMetrics: {
          avgTimeMs: proc.timeN ? Math.round(proc.timeSum / proc.timeN) : null,
          avgAnswerChanges: proc.chN ? Number((proc.chSum / proc.chN).toFixed(1)) : null,
          attempts: proc.attempts,
        },
        dominantPatterns: [...PATTERN_BANK[st.persona]].slice(0, 2),
        strengthDimensions: [...new Set(['ACADEMIC_MASTERY', ...approvedDims])].slice(0, 3),
        growthEdges: weakest ? [`${weakest[0].toLowerCase()}-level questions`] : [CODE_STRENGTHS[st.persona]],
        currentFocus: st.persona === 'rusher' ? 'Try reading each question twice before answering — accuracy first, speed second' : 'Keep building on analysis-level problems with one harder practice set each week',
        sourceCounts: { quizAttempts: proc.attempts, reflections: (reflByPerson.get(st.personId) ?? []).length, observations: (obsByPerson.get(st.personId) ?? []).length, approvedSignals: approvedDims.length },
      },
    });
  }

  // ---------- 10. announcements ----------
  console.log('Announcements...');
  const annRows = ANNOUNCEMENTS.map(([title, body, audience, p]) => ({
    id: uuid(), institutionId, authorId: (chance(0.5) && principalUser ? principalUser : adminUser).id,
    title, body, audience, createdAt: atProgress(p, 1),
  }));
  await prisma.announcement.createMany({ data: annRows });

  // year-seed marker
  await prisma.extractionRun.create({
    data: { institutionId, trigger: 'YEAR_SEED', status: 'DONE', inputsCount: 0, signalsProposed: 0, finishedAt: new Date() },
  });

  console.log('\n=== YEAR SEED COMPLETE ===');
  console.log(`quizzes: ${quizRows.length} | attempts: ${attemptRows.length} | responses: ${responseRows.length}`);
  console.log(`observations: +${obsRows.length} | reflections: +${reflRows.length} | chat sessions: ${sessionRows.length}`);
  console.log(`term reports: ${reportRows.length} | signals: ${signalRows.length} | events: ${eventRows.length} | self-maps: ${students.length}`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
