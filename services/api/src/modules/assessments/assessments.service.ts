import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtPayload } from '@sahayak/shared';

@Injectable()
export class AssessmentsService {
  private xaiApiKey: string;

  constructor(private readonly configService: ConfigService) {
    this.xaiApiKey = this.configService.get<string>('XAI_API_KEY') || '';
  }

  async generateAssessment(
    user: JwtPayload,
    params: {
      subject: string;
      grade: number;
      topic: string;
      questionCount: number;
      difficulty: 'EASY' | 'MEDIUM' | 'HARD' | 'MIXED';
      format: 'MCQ' | 'SHORT_ANSWER' | 'MIXED';
      maxMarks?: number;
      duration?: number;
    },
  ): Promise<{ assessment: string; title: string }> {
    if (!this.xaiApiKey) {
      throw new Error('XAI_API_KEY not configured');
    }

    const formatInstruction = {
      MCQ: 'All questions must be multiple choice with 4 options (a-d).',
      SHORT_ANSWER: 'All questions must be short/long answer questions.',
      MIXED: 'Mix of MCQs (about half), short answer, and 1-2 long answer questions.',
    }[params.format];

    const prompt = `You are an expert CBSE teacher creating a printable test paper.

Create a test paper with these specs:
- Subject: ${params.subject}
- Grade: ${params.grade}
- Topic: ${params.topic}
- Number of questions: ${params.questionCount}
- Difficulty: ${params.difficulty === 'MIXED' ? 'Mix of easy, medium and hard questions' : params.difficulty.toLowerCase()}
- Format: ${formatInstruction}
- Maximum marks: ${params.maxMarks || params.questionCount * 2}
- Time allowed: ${params.duration || 60} minutes

Structure the paper exactly like a real school test paper:
1. Header: subject, grade, topic, max marks, time allowed
2. General instructions (3-4 lines)
3. Questions numbered sequentially, with marks per question shown in brackets
4. Group by section if mixed format (Section A: MCQ, Section B: Short Answer, Section C: Long Answer)

After the paper, add a separate ANSWER KEY section with brief answers/marking hints for each question.

Keep it printable and classroom-ready.`;

    try {
      const response = await fetch('https://api.x.ai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.xaiApiKey}`,
        },
        body: JSON.stringify({
          model: 'grok-3-mini',
          max_tokens: 3000,
          messages: [{ role: 'user', content: prompt }],
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        throw new Error(`xAI API error: ${response.status} ${error}`);
      }

      const data = (await response.json()) as {
        choices: Array<{ message: { content: string } }>;
      };
      const assessmentText = data.choices[0]?.message?.content || 'Failed to generate assessment';

      const title = `${params.subject} Test - Grade ${params.grade}: ${params.topic}`;

      return { assessment: assessmentText, title };
    } catch (error) {
      throw new Error(
        `Failed to generate assessment: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
}
