/**
 * Seeds the canonical 8 Development Dimensions (PRD Ch. 17) as GLOBAL rows
 * (institutionId = null). Idempotent: skips codes that already exist globally.
 * Run: node prisma/seed-dimensions.js
 */
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const DIMENSIONS = [
  {
    code: 'ACADEMIC_MASTERY',
    name: 'Academic Mastery',
    description:
      'Knowledge, application, analysis, creation, and mastery of school subjects. Sub-dimensions: Knowledge, Application, Analysis, Creation, Mastery.',
  },
  {
    code: 'COMMUNICATION',
    name: 'Communication Excellence',
    description:
      'Expressing and exchanging ideas clearly. Sub-dimensions: Speaking, Writing, Listening, Presentation, Storytelling, Persuasion, Debate.',
  },
  {
    code: 'CRITICAL_THINKING',
    name: 'Critical Thinking & Problem Solving',
    description:
      'Reasoning and problem-solving from evidence — never IQ or intelligence labels. Sub-dimensions: Reasoning, Research, Decision Making, Systems Thinking, Problem Solving.',
  },
  {
    code: 'CREATIVITY',
    name: 'Creativity & Innovation',
    description:
      'Generating and trying ideas. Sub-dimensions: Idea Generation, Experimentation, Design Thinking, Entrepreneurship, Artistic Expression.',
  },
  {
    code: 'LEADERSHIP_COLLABORATION',
    name: 'Leadership & Collaboration',
    description:
      'Working with and lifting others — never rankings or scores. Sub-dimensions: Teamwork, Initiative, Responsibility, Conflict Resolution, Mentorship, Service.',
  },
  {
    code: 'SELF_DIRECTED_LEARNING',
    name: 'Self-Directed Learning & Agency',
    description:
      'Owning one\'s learning. Sub-dimensions: Goal Setting, Reflection, Time Management, Curiosity, Learning Independence, Adaptability.',
  },
  {
    code: 'DIGITAL_AI_LITERACY',
    name: 'Digital & AI Literacy',
    description:
      'Using digital tools and AI wisely. Sub-dimensions: AI Understanding, Prompting, Verification, Ethics, Automation, Human-AI Collaboration.',
  },
  {
    code: 'PURPOSE_CHARACTER',
    name: 'Purpose, Character & Contribution',
    description:
      'Values in action — never character scores. Sub-dimensions: Empathy, Responsibility, Integrity, Community Contribution, Service, Purpose Exploration.',
  },
];

async function main() {
  let created = 0;
  for (const d of DIMENSIONS) {
    const existing = await prisma.developmentDimension.findFirst({
      where: { institutionId: null, code: d.code },
    });
    if (existing) continue;
    await prisma.developmentDimension.create({
      data: { institutionId: null, code: d.code, name: d.name, description: d.description },
    });
    created++;
  }
  console.log(`Dimensions seeded: ${created} created, ${DIMENSIONS.length - created} already present`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
