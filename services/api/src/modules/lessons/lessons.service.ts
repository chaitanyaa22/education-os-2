import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../common/prisma/prisma.service';
import { JwtPayload } from '@sahayak/shared';

@Injectable()
export class LessonsService {
  private xaiApiKey: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    this.xaiApiKey = this.configService.get<string>('XAI_API_KEY') || '';
  }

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
    if (!this.xaiApiKey) {
      throw new Error('XAI_API_KEY not configured');
    }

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
      const response = await fetch('https://api.x.ai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.xaiApiKey}`,
        },
        body: JSON.stringify({
          model: 'grok-3-mini',
          max_tokens: 2000,
          messages: [
            {
              role: 'user',
              content: prompt,
            },
          ],
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        throw new Error(`xAI API error: ${response.status} ${error}`);
      }

      const data = (await response.json()) as {
        choices: Array<{ message: { content: string } }>;
      };
      const lessonText = data.choices[0]?.message?.content || 'Failed to generate lesson';

      // Generate title from subject + topic
      const title = `${params.subject} - Grade ${params.grade}: ${params.topic}`;

      return {
        lesson: lessonText,
        title,
      };
    } catch (error) {
      throw new Error(`Failed to generate lesson: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}
