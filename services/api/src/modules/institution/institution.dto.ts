import { z } from 'zod';

/**
 * DTO for toggling module activation
 */
export const ModuleToggleDtoSchema = z.object({
  moduleId: z.string().min(1, 'Module ID is required'),
  enabled: z.boolean(),
});

export type ModuleToggleDto = z.infer<typeof ModuleToggleDtoSchema>;

/**
 * DTO for bulk CSV import of students + parents
 * File upload handled by multipart middleware
 */
export const StudentImportDtoSchema = z.object({
  csvContent: z.string(),
});

export type StudentImportDto = z.infer<typeof StudentImportDtoSchema>;
