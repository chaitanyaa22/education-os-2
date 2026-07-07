/**
 * JWT payload shape — decoded from signed token
 * Used across API + Web for user context in requests
 */
export interface JwtPayload {
  institutionId: string;
  userId: string;
  role: 'ADMIN' | 'PRINCIPAL' | 'TEACHER' | 'STUDENT' | 'PARENT';
  classGroupIds?: string[]; // TEACHER only
  guardedPersonIds?: string[]; // PARENT only
  iat: number;
  exp: number;
}
