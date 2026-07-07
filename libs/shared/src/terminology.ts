import type { InstitutionType } from './roles';

/**
 * Terminology layer: all user-facing structural nouns resolve through this,
 * so a school sees "Class"/"Term"/"Teacher" and a coaching institute sees
 * "Batch"/"Cycle"/"Faculty". Stored per-institution (Institution.terminology);
 * these are the type + defaults. See CLAUDE.md platform rule 2.
 */
export interface Terminology {
  classGroup: string;
  term: string;
  teacher: string;
  student: string;
  guardian: string;
}

export const DEFAULT_TERMINOLOGY: Record<InstitutionType, Terminology> = {
  SCHOOL: { classGroup: 'Class', term: 'Term', teacher: 'Teacher', student: 'Student', guardian: 'Parent' },
  COACHING: { classGroup: 'Batch', term: 'Cycle', teacher: 'Faculty', student: 'Student', guardian: 'Parent' },
  COLLEGE: { classGroup: 'Section', term: 'Semester', teacher: 'Professor', student: 'Student', guardian: 'Guardian' },
};
