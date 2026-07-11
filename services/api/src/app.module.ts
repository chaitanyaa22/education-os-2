import { Module, MiddlewareConsumer } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { HealthController } from './health.controller';
import { AuthModule } from './modules/auth/auth.module';
import { InstitutionModule } from './modules/institution/institution.module';
import { LessonsModule } from './modules/lessons/lessons.module';
import { AssessmentsModule } from './modules/assessments/assessments.module';
import { StudentsModule } from './modules/students/students.module';
import { ObservationsModule } from './modules/observations/observations.module';
import { PtmModule } from './modules/ptm/ptm.module';
import { ReportsModule } from './modules/reports/reports.module';
import { PrincipalModule } from './modules/principal/principal.module';
import { CompanionModule } from './modules/companion/companion.module';
import { AnnouncementsModule } from './modules/announcements/announcements.module';
import { TimetableModule } from './modules/timetable/timetable.module';
import { AiUsageModule } from './modules/ai-usage/ai-usage.module';
import { QuizzesModule } from './modules/quizzes/quizzes.module';
import { IntelligenceModule } from './modules/intelligence/intelligence.module';
import { InsightsModule } from './modules/insights/insights.module';
import { TenantMiddleware } from './common/tenant/tenant.middleware';
import { PrismaService } from './common/prisma/prisma.service';
import { LlmModule } from './common/llm/llm.module';
import { SelfMapModule } from './common/self-map/self-map.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    LlmModule,
    SelfMapModule,
    AuthModule,
    InstitutionModule,
    LessonsModule,
    AssessmentsModule,
    StudentsModule,
    ObservationsModule,
    PtmModule,
    ReportsModule,
    PrincipalModule,
    CompanionModule,
    AnnouncementsModule,
    TimetableModule,
    AiUsageModule,
    QuizzesModule,
    IntelligenceModule,
    InsightsModule,
  ],
  controllers: [HealthController],
  providers: [PrismaService],
})
export class AppModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(TenantMiddleware).forRoutes('*');
  }
}
