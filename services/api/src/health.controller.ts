import { Controller, Get } from '@nestjs/common';
import { MODULE_REGISTRY } from '@sahayak/shared';

@Controller('health')
export class HealthController {
  @Get()
  health() {
    return {
      status: 'ok',
      service: 'sahayak-api',
      modules: MODULE_REGISTRY.map((m) => m.id),
      time: new Date().toISOString(),
    };
  }
}
