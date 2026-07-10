import { Injectable } from '@nestjs/common';
import { JwtPayload } from '@sahayak/shared';
import { LlmService } from '../../common/llm/llm.service';

@Injectable()
export class LessonsService {
  constructor(private readonly llm: LlmService) {}

  async generateLesson(
    user: JwtPayload,
    params: {
      subject: string;
      grade: number;
      topic: string;
      duration?: number;
      objectives?: string;
    },
  ): Promise<{ lesson: string; title: string }> {
    const prompt = `You are an expert teacher creating a lesson plan for CBSE curriculum.

Generate a detailed lesson plan with the following specs:
- Subject: ${params.subject}
- Grade: ${params.grade}
- Topic: ${params.topic}
- Duration: ${params.duration || 45} minutes
- Learning Objectives: ${params.objectives || 'Student will understand the topic and apply key concepts'}

Format the lesson plan with:
1. Learning Objectives (2-3 bullet points)
2. Key Concepts (3-5 points with brief explanations)
3. Teaching Strategy (5-7 steps)
4. Activities (2-3 engaging activities)
5. Assessment (2-3 methods)
6. Resources Needed
7. Home Assignment

Keep it practical and implementable.`;

    try {
      const { text } = await this.llm.complete({
        user,
        feature: 'lesson.generate',
        promptVersion: 'v1',
        maxTokens: 2000,
        messages: [{ role: 'user', content: prompt }],
      });
      const lessonText = text || 'Failed to generate lesson';
      const title = `${params.subject} - Grade ${params.grade}: ${params.topic}`;
      return { lesson: lessonText, title };
    } catch (error) {
      throw new Error(`Failed to generate lesson: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}
