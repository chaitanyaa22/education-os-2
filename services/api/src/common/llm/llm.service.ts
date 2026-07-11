import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ZodType, ZodTypeDef } from 'zod';
import { PrismaService } from '../prisma/prisma.service';
import { JwtPayload } from '@sahayak/shared';

interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

interface CompleteOpts {
  user: JwtPayload;
  feature: string; // e.g. 'assessment.generate'
  promptVersion: string; // e.g. 'v1'
  messages: ChatMessage[];
  maxTokens?: number;
  model?: string;
}

interface Usage {
  inputTokens: number;
  outputTokens: number;
}

/**
 * Shared LLM client for all AI features.
 * - Single place that talks to xAI Grok (OpenAI-compatible).
 * - Writes an AiGenerationLog row per call (tokens / latency / cost / status).
 * - completeJson() enforces + validates JSON with one automatic retry.
 */
@Injectable()
export class LlmService {
  private readonly logger = new Logger(LlmService.name);
  private readonly apiKey: string;
  private readonly defaultModel: string;
  private readonly endpoint = 'https://api.x.ai/v1/chat/completions';
  // Approximate grok-3-mini rates (USD per 1M tokens); override via env for accuracy.
  private readonly inputRate: number;
  private readonly outputRate: number;

  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    this.apiKey = this.configService.get<string>('XAI_API_KEY') || '';
    this.defaultModel = this.configService.get<string>('XAI_MODEL') || 'grok-3-mini';
    this.inputRate = Number(this.configService.get('XAI_INPUT_RATE_PER_M') ?? 0.3);
    this.outputRate = Number(this.configService.get('XAI_OUTPUT_RATE_PER_M') ?? 0.5);
  }

  /** Raw text completion. Writes an AiGenerationLog row. */
  async complete(opts: CompleteOpts): Promise<{ text: string; usage: Usage }> {
    if (!this.apiKey) throw new Error('XAI_API_KEY not configured');
    const model = opts.model || this.defaultModel;
    const started = Date.now();

    try {
      const response = await fetch(this.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model,
          max_tokens: opts.maxTokens ?? 1500,
          messages: opts.messages,
        }),
      });

      if (!response.ok) {
        const errBody = await response.text();
        throw new Error(`xAI API error: ${response.status} ${errBody}`);
      }

      const data = (await response.json()) as {
        choices: Array<{ message: { content: string } }>;
        usage?: { prompt_tokens?: number; completion_tokens?: number };
      };
      const text = data.choices[0]?.message?.content?.trim() || '';
      const usage: Usage = {
        inputTokens: data.usage?.prompt_tokens ?? 0,
        outputTokens: data.usage?.completion_tokens ?? 0,
      };

      await this.log(opts, model, usage, Date.now() - started, 'VALID');
      return { text, usage };
    } catch (error) {
      await this.log(
        opts,
        model,
        { inputTokens: 0, outputTokens: 0 },
        Date.now() - started,
        'FAILED',
        error instanceof Error ? error.message.slice(0, 200) : 'unknown',
      );
      throw error;
    }
  }

  /**
   * Structured completion: appends a JSON instruction, strips code fences,
   * parses + validates against the Zod schema, and retries once on failure.
   */
  async completeJson<T>(opts: CompleteOpts & { schema: ZodType<T, ZodTypeDef, unknown> }): Promise<T> {
    const jsonInstruction: ChatMessage = {
      role: 'system',
      content:
        'Respond with ONLY valid JSON matching the requested shape. No prose, no markdown fences, no explanation before or after the JSON.',
    };
    const messages = [jsonInstruction, ...opts.messages];

    let lastErr: unknown;
    for (let attempt = 0; attempt < 2; attempt++) {
      const { text } = await this.complete({
        ...opts,
        messages,
        // mark retries in the log via feature suffix
        feature: attempt === 0 ? opts.feature : `${opts.feature}#retry`,
      });
      try {
        const cleaned = this.stripFences(text);
        const parsed = JSON.parse(cleaned);
        return opts.schema.parse(parsed);
      } catch (err) {
        lastErr = err;
        this.logger.warn(`completeJson parse/validate failed (attempt ${attempt + 1}) for ${opts.feature}`);
        messages.push({
          role: 'user',
          content: 'That was not valid JSON in the required shape. Respond again with ONLY the corrected JSON.',
        });
      }
    }
    throw new Error(
      `completeJson failed after retry for ${opts.feature}: ${lastErr instanceof Error ? lastErr.message : String(lastErr)}`,
    );
  }

  private stripFences(text: string): string {
    const trimmed = text.trim();
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced) return fenced[1].trim();
    // Fall back to the first {...} or [...] block
    const objStart = trimmed.search(/[{[]/);
    if (objStart > 0) return trimmed.slice(objStart);
    return trimmed;
  }

  private async log(
    opts: CompleteOpts,
    model: string,
    usage: Usage,
    latencyMs: number,
    validationStatus: 'VALID' | 'RETRIED' | 'FAILED',
    errorCode?: string,
  ): Promise<void> {
    const costUsd =
      (usage.inputTokens / 1_000_000) * this.inputRate +
      (usage.outputTokens / 1_000_000) * this.outputRate;
    try {
      await this.prisma.aiGenerationLog.create({
        data: {
          institutionId: opts.user.institutionId,
          userId: opts.user.userId,
          feature: opts.feature,
          promptTemplateId: opts.feature,
          promptVersion: opts.promptVersion,
          model,
          inputTokens: usage.inputTokens,
          outputTokens: usage.outputTokens,
          costUsd: costUsd.toFixed(6),
          latencyMs,
          validationStatus,
          errorCode,
        },
      });
    } catch (e) {
      // Never let logging failure break a generation
      this.logger.error(`AiGenerationLog write failed: ${e instanceof Error ? e.message : e}`);
    }
  }
}
