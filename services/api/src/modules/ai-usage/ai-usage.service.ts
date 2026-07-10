import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { JwtPayload } from '@sahayak/shared';

@Injectable()
export class AiUsageService {
  constructor(private readonly prisma: PrismaService) {}

  /** Institution-scoped AI usage summary for the admin panel. */
  async getSummary(user: JwtPayload) {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const logs = await this.prisma.aiGenerationLog.findMany({
      where: { institutionId: user.institutionId, createdAt: { gte: thirtyDaysAgo } },
      orderBy: { createdAt: 'desc' },
      take: 2000,
    });

    const byFeature: Record<
      string,
      { calls: number; inputTokens: number; outputTokens: number; costUsd: number; latencySum: number; failures: number }
    > = {};
    let totalCost = 0;
    let totalCalls = 0;
    let totalFailures = 0;

    for (const l of logs) {
      const key = l.feature.replace(/#retry$/, '');
      byFeature[key] ??= { calls: 0, inputTokens: 0, outputTokens: 0, costUsd: 0, latencySum: 0, failures: 0 };
      const f = byFeature[key];
      f.calls += 1;
      f.inputTokens += l.inputTokens;
      f.outputTokens += l.outputTokens;
      f.costUsd += Number(l.costUsd);
      f.latencySum += l.latencyMs;
      if (l.validationStatus === 'FAILED') f.failures += 1;
      totalCost += Number(l.costUsd);
      totalCalls += 1;
      if (l.validationStatus === 'FAILED') totalFailures += 1;
    }

    const features = Object.entries(byFeature)
      .map(([feature, f]) => ({
        feature,
        calls: f.calls,
        inputTokens: f.inputTokens,
        outputTokens: f.outputTokens,
        costUsd: Number(f.costUsd.toFixed(4)),
        avgLatencyMs: f.calls ? Math.round(f.latencySum / f.calls) : 0,
        failures: f.failures,
      }))
      .sort((a, b) => b.calls - a.calls);

    return {
      windowDays: 30,
      totals: {
        calls: totalCalls,
        costUsd: Number(totalCost.toFixed(4)),
        failures: totalFailures,
      },
      features,
    };
  }
}
