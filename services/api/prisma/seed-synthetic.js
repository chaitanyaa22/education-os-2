/**
 * Synthetic demo data seeder.
 * Populates the demo institution (the one teacher@test.com belongs to) with:
 *   - 6 class groups (6A/6B/7A/7B/8A/8B)
 *   - 10 teachers   (teacher1..10@demo.school / Teacher@123456)
 *   - 100 students  (Person + StudentProfile + STUDENT login studentN@demo.school / Student@123456)
 *   - 100 parents   (parentN@demo.school / Parent@123456, guardianship 1:1 with students)
 *   - ~400 observations with dimension tags -> DevelopmentEvents (spread over 60 days)
 *   - ~150 reflections -> DevelopmentEvents
 *   - 30 parent reports (20 approved w/ REPORT_APPROVED events, 10 drafts)
 *
 * Idempotent-ish: skips if demo teachers already exist.
 * Run: node prisma/seed-synthetic.js
 */
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

const FIRST_NAMES = [
  'Aarav','Vivaan','Aditya','Arjun','Sai','Reyansh','Krishna','Ishaan','Shaurya','Atharv',
  'Ananya','Diya','Saanvi','Aadhya','Kiara','Pari','Anika','Navya','Myra','Sara',
  'Rohan','Kabir','Dev','Veer','Yash','Arnav','Rudra','Om','Parth','Dhruv',
  'Ishita','Riya','Tanvi','Prisha','Aarohi','Meera','Avni','Mahi','Jiya','Khushi',
  'Aryan','Advait','Vihaan','Samarth','Pranav','Tejas','Harsh','Nikhil','Laksh','Ayaan',
];
const LAST_NAMES = [
  'Sharma','Verma','Gupta','Singh','Kumar','Patel','Mehta','Joshi','Agarwal','Malhotra',
  'Reddy','Nair','Iyer','Chopra','Kapoor','Bansal','Saxena','Mishra','Pandey','Tiwari',
];
const TEACHER_NAMES = [
  'Sunita Rao','Rajesh Khanna','Priya Menon','Amit Deshmukh','Kavita Srivastava',
  'Manoj Bhatt','Neha Kulkarni','Suresh Pillai','Ritu Chawla','Vikram Sethi',
];
const DIMENSIONS = ['curiosity','leadership','resilience','teamwork','creativity','discipline','communication','empathy'];

const OBSERVATION_TEMPLATES = [
  ['{n} asked three thoughtful questions about {t} and stayed back to discuss more.', ['curiosity']],
  ['{n} organised their group during the {t} activity and made sure everyone had a task.', ['leadership','teamwork']],
  ['{n} struggled with {t} at first but kept trying different approaches until it worked.', ['resilience']],
  ['{n} helped a classmate understand {t} patiently after finishing their own work.', ['empathy','communication']],
  ['{n} presented their {t} project confidently and answered questions clearly.', ['communication']],
  ['{n} came up with an unusual and clever approach to the {t} problem.', ['creativity']],
  ['{n} was distracted during {t} class and needed two reminders to focus.', ['discipline']],
  ['{n} submitted {t} homework late twice this week; discussed a routine with them.', ['discipline']],
  ['{n} worked very well in the {t} pair task, sharing and listening.', ['teamwork']],
  ['{n} showed real improvement in {t} after last week\'s feedback.', ['resilience','discipline']],
];
const TOPICS = ['fractions','photosynthesis','grammar','the water cycle','Indian history','geometry','electricity','essay writing','map reading','algebra'];

const REFLECTION_TEXTS = [
  'Today I learned about {t}. It was confusing at first but I think I understand it now.',
  'I helped my friend with {t} today and it made me feel good about myself.',
  'The {t} class was really interesting, I want to learn more about it.',
  'I found {t} hard today. I will ask my teacher tomorrow.',
  'I am proud that I finished my {t} homework without any help.',
  'I want to get better at {t} this week. I will practice every day.',
];

const rand = (arr) => arr[Math.floor(Math.random() * arr.length)];
const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const daysAgo = (n) => new Date(Date.now() - n * 24 * 60 * 60 * 1000 - randInt(0, 8 * 3600 * 1000));

async function main() {
  // Find the demo institution via teacher@test.com
  const anchor = await prisma.user.findFirst({
    where: { email: 'teacher@test.com' },
  });
  if (!anchor) throw new Error('teacher@test.com not found — seed the base accounts first');
  const institutionId = anchor.institutionId;
  console.log(`Seeding institution ${institutionId}`);

  const existing = await prisma.user.findFirst({
    where: { institutionId, email: 'teacher1@demo.school' },
  });
  if (existing) {
    console.log('Demo data already seeded (teacher1@demo.school exists). Aborting.');
    return;
  }

  const [teacherHash, studentHash, parentHash] = await Promise.all([
    bcrypt.hash('Teacher@123456', 10),
    bcrypt.hash('Student@123456', 10),
    bcrypt.hash('Parent@123456', 10),
  ]);

  // 1. Teachers
  const teachers = [];
  for (let i = 0; i < 10; i++) {
    teachers.push(
      await prisma.user.create({
        data: {
          institutionId,
          email: `teacher${i + 1}@demo.school`,
          passwordHash: teacherHash,
          fullName: TEACHER_NAMES[i],
          role: 'TEACHER',
          status: 'ACTIVE',
          emailVerified: new Date(),
        },
      }),
    );
  }
  console.log(`✓ ${teachers.length} teachers`);

  // 2. Class groups (6A..8B), class teachers from the pool
  const classGroups = [];
  const gradeSections = [[6,'A'],[6,'B'],[7,'A'],[7,'B'],[8,'A'],[8,'B']];
  for (let i = 0; i < gradeSections.length; i++) {
    const [grade, section] = gradeSections[i];
    classGroups.push(
      await prisma.classGroup.create({
        data: {
          institutionId,
          grade,
          name: `${grade}${section}`,
          classTeacherId: teachers[i % teachers.length].id,
        },
      }),
    );
  }
  console.log(`✓ ${classGroups.length} class groups`);

  // 3. Students: Person + StudentProfile + STUDENT user, spread across classes
  const students = [];
  const usedNames = new Set();
  for (let i = 0; i < 100; i++) {
    let first, last, key;
    do {
      first = rand(FIRST_NAMES);
      last = rand(LAST_NAMES);
      key = `${first} ${last}`;
    } while (usedNames.has(key));
    usedNames.add(key);

    const classGroup = classGroups[i % classGroups.length];
    const person = await prisma.person.create({
      data: {
        institutionId,
        firstName: first,
        lastName: last,
        studentProfile: {
          create: {
            institutionId,
            admissionNo: `DEMO-${String(i + 1).padStart(3, '0')}`,
            classGroupId: classGroup.id,
          },
        },
      },
    });
    await prisma.user.create({
      data: {
        institutionId,
        email: `student${i + 1}@demo.school`,
        passwordHash: studentHash,
        fullName: key,
        role: 'STUDENT',
        status: 'ACTIVE',
        emailVerified: new Date(),
        personId: person.id,
      },
    });
    students.push({ person, grade: classGroup.grade });
  }
  console.log(`✓ ${students.length} students (with logins)`);

  // 4. Parents: one per student, guardianship linked
  for (let i = 0; i < 100; i++) {
    const s = students[i];
    const relation = i % 2 === 0 ? 'FATHER' : 'MOTHER';
    const parentFirst = relation === 'FATHER' ? 'Mr' : 'Mrs';
    const parent = await prisma.user.create({
      data: {
        institutionId,
        email: `parent${i + 1}@demo.school`,
        passwordHash: parentHash,
        fullName: `${parentFirst} ${s.person.lastName}`,
        role: 'PARENT',
        status: 'ACTIVE',
        emailVerified: new Date(),
      },
    });
    await prisma.guardianship.create({
      data: {
        institutionId,
        guardianUserId: parent.id,
        personId: s.person.id,
        relation,
      },
    });
  }
  console.log('✓ 100 parents + guardianships');

  // 5. Observations -> DevelopmentEvents (~400, spread over 60 days)
  let obsCount = 0;
  for (const s of students) {
    const n = randInt(2, 6);
    for (let j = 0; j < n; j++) {
      const [template, dims] = rand(OBSERVATION_TEMPLATES);
      const text = template.replace('{n}', s.person.firstName).replace('{t}', rand(TOPICS));
      const teacher = rand(teachers);
      const when = daysAgo(randInt(0, 60));
      const summary = text.length > 200 ? `${text.slice(0, 197)}...` : text;
      await prisma.$transaction([
        prisma.observationNote.create({
          data: {
            institutionId,
            personId: s.person.id,
            teacherId: teacher.id,
            text,
            tags: dims,
            createdAt: when,
          },
        }),
      ]).then(async ([note]) => {
        await prisma.developmentEvent.create({
          data: {
            institutionId,
            personId: s.person.id,
            type: 'OBSERVATION',
            sourceModule: 'teacher-copilot',
            refTable: 'ObservationNote',
            refId: note.id,
            dimensions: dims,
            summary,
            occurredAt: when,
          },
        });
      });
      obsCount++;
    }
  }
  console.log(`✓ ${obsCount} observations + events`);

  // 6. Reflections (~150 across half the students)
  let reflCount = 0;
  for (const s of students.slice(0, 50)) {
    const n = randInt(2, 4);
    for (let j = 0; j < n; j++) {
      const text = rand(REFLECTION_TEXTS).replace('{t}', rand(TOPICS));
      const when = daysAgo(randInt(0, 30));
      const reflection = await prisma.reflection.create({
        data: {
          institutionId,
          personId: s.person.id,
          prompt: 'What is one thing you learned today?',
          text,
          createdAt: when,
        },
      });
      await prisma.developmentEvent.create({
        data: {
          institutionId,
          personId: s.person.id,
          type: 'REFLECTION',
          sourceModule: 'student-companion',
          refTable: 'Reflection',
          refId: reflection.id,
          dimensions: ['self-awareness'],
          summary: text.length > 200 ? `${text.slice(0, 197)}...` : text,
          occurredAt: when,
        },
      });
      reflCount++;
    }
  }
  console.log(`✓ ${reflCount} reflections + events`);

  // 7. Parent reports: 20 approved + 10 drafts
  for (let i = 0; i < 30; i++) {
    const s = students[i];
    const approved = i < 20;
    const teacher = rand(teachers);
    const when = daysAgo(randInt(0, 45));
    const report = await prisma.parentReport.create({
      data: {
        institutionId,
        personId: s.person.id,
        teacherId: teacher.id,
        title: `Progress Report: ${s.person.firstName} ${s.person.lastName}`,
        content: `**Overview**\n${s.person.firstName} is settling well into Grade ${s.grade} and participating actively in class.\n\n**Strengths we are seeing**\n- Engages with new topics and asks questions\n- Works well with classmates\n\n**Areas we are working on**\n- Building a steady homework routine\n\n**How you can support at home**\n- Ask ${s.person.firstName} to explain one thing they learned each day\n- Keep a fixed 30-minute quiet study time`,
        status: approved ? 'APPROVED' : 'DRAFT',
        approvedAt: approved ? when : null,
        createdAt: when,
      },
    });
    if (approved) {
      await prisma.developmentEvent.create({
        data: {
          institutionId,
          personId: s.person.id,
          type: 'REPORT_APPROVED',
          sourceModule: 'teacher-copilot',
          refTable: 'ParentReport',
          refId: report.id,
          dimensions: [],
          summary: 'Progress report approved and shared with parents',
          occurredAt: when,
        },
      });
    }
  }
  console.log('✓ 30 parent reports (20 approved, 10 drafts)');

  console.log('\nDone. Demo logins (all in the same institution):');
  console.log('  teacher1..10@demo.school / Teacher@123456');
  console.log('  student1..100@demo.school / Student@123456');
  console.log('  parent1..100@demo.school / Parent@123456');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
