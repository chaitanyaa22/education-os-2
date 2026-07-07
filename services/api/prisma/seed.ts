import { PrismaClient, InstitutionType, Role } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding demo institutions...');

  // Demo School
  const school = await prisma.institution.create({
    data: {
      name: 'Delhi Public School (Demo)',
      type: 'SCHOOL' as InstitutionType,
      board: 'CBSE',
      city: 'Delhi',
      state: 'Delhi',
      academicYearLabel: '2026-27',
      terminology: {
        classGroup: 'Class',
        term: 'Term',
        teacher: 'Teacher',
        student: 'Student',
        guardian: 'Parent',
      },
    },
  });

  // Demo Coaching
  const coaching = await prisma.institution.create({
    data: {
      name: 'Elite JEE Coaching (Demo)',
      type: 'COACHING' as InstitutionType,
      board: null,
      city: 'Mumbai',
      state: 'Maharashtra',
      academicYearLabel: '2026-27',
      terminology: {
        classGroup: 'Batch',
        term: 'Cycle',
        teacher: 'Faculty',
        student: 'Student',
        guardian: 'Parent',
      },
    },
  });

  // Admin users
  const schoolAdmin = await prisma.user.create({
    data: {
      institutionId: school.id,
      email: 'admin@dps.school',
      passwordHash: 'demo-hash', // placeholder; real hash in production
      fullName: 'Admin DPS',
      role: 'ADMIN' as Role,
    },
  });

  const coachingAdmin = await prisma.user.create({
    data: {
      institutionId: coaching.id,
      email: 'admin@elitejee.in',
      passwordHash: 'demo-hash',
      fullName: 'Admin Elite',
      role: 'ADMIN' as Role,
    },
  });

  // Module activations
  await prisma.moduleActivation.createMany({
    data: [
      { institutionId: school.id, moduleId: 'teacher-copilot', enabled: true },
      { institutionId: school.id, moduleId: 'admin-office', enabled: true },
      { institutionId: coaching.id, moduleId: 'teacher-copilot', enabled: true },
      { institutionId: coaching.id, moduleId: 'admin-office', enabled: true },
    ],
  });

  // Sample subjects
  const science = await prisma.subject.create({
    data: { institutionId: school.id, name: 'Science', code: 'SCI' },
  });
  const math = await prisma.subject.create({
    data: { institutionId: school.id, name: 'Mathematics', code: 'MATH' },
  });

  // Sample NCERT chapters (grade 7 science, abbreviated)
  await prisma.chapter.createMany({
    data: [
      {
        institutionId: school.id,
        subjectId: science.id,
        grade: 7,
        orderIndex: 1,
        title: 'Nutrition in Plants',
        learningOutcomes: ['Understand photosynthesis', 'Learn about nutrients in plants'],
        sourceRef: 'NCERT Class 7 Science Ch. 1',
      },
      {
        institutionId: school.id,
        subjectId: science.id,
        grade: 7,
        orderIndex: 2,
        title: 'Nutrition in Animals',
        learningOutcomes: ['Understand animal digestion', 'Learn food chains'],
        sourceRef: 'NCERT Class 7 Science Ch. 2',
      },
      {
        institutionId: school.id,
        subjectId: math.id,
        grade: 7,
        orderIndex: 1,
        title: 'Integers',
        learningOutcomes: ['Understand positive and negative integers', 'Number operations'],
        sourceRef: 'NCERT Class 7 Math Ch. 1',
      },
    ],
  });

  // Global development dimensions
  await prisma.developmentDimension.createMany({
    data: [
      { code: 'curiosity', name: 'Curiosity', description: 'Asks questions and explores' },
      { code: 'leadership', name: 'Leadership', description: 'Takes initiative and guides others' },
      { code: 'resilience', name: 'Resilience', description: 'Persists through challenges' },
      { code: 'collaboration', name: 'Collaboration', description: 'Works well with peers' },
      { code: 'communication', name: 'Communication', description: 'Expresses ideas clearly' },
    ],
  });

  console.log('✅ Seeded 2 demo institutions, users, subjects, chapters, and dimensions');
  console.log(`   School: ${school.id}`);
  console.log(`   Coaching: ${coaching.id}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
