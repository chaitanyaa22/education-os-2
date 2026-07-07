import { HealthController } from './health.controller';

describe('HealthController', () => {
  it('reports ok with the beta module registry', () => {
    const res = new HealthController().health();
    expect(res.status).toBe('ok');
    expect(res.modules).toEqual([
      'teacher-copilot',
      'student-companion',
      'parent-portal',
      'principal-intelligence',
      'admin-office',
    ]);
  });
});
