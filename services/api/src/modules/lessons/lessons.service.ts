import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../common/prisma/prisma.service';
import { JwtPayload } from '@sahayak/shared';

@Injectable()
export class LessonsService {
  private anthropicApiKey: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    this.anthropicApiKey = this.configService.get<string>('ANTHROPIC_API_KEY') || '';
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
    if (!this.anthropicApiKey || this.anthropicApiKey === 'your_api_key_here') {
      throw new Error('ANTHROPIC_API_KEY not configured');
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
      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': this.anthropicApiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: 'claude-3-5-sonnet-20241022',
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
        throw new Error(`Claude API error: ${response.status} ${error}`);
      }

      const data = (await response.json()) as { content: Array<{ type: string; text: string }> };
      const lessonText = data.content[0]?.text || 'Failed to generate lesson';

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
