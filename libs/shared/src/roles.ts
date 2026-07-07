export const ROLES = ['ADMIN', 'PRINCIPAL', 'TEACHER', 'STUDENT', 'PARENT'] as const;
export type Role = (typeof ROLES)[number];

export const INSTITUTION_TYPES = ['SCHOOL', 'COACHING', 'COLLEGE'] as const;
export type InstitutionType = (typeof INSTITUTION_TYPES)[number];
