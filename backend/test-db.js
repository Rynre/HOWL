const crypto = require('crypto');

const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function main() {
  const role = await prisma.customRole.create({
    data: {
      id: crypto.randomUUID(),
      name: 'Test Role'
    }
  });

  console.log('Created:', role.name);

  const count = await prisma.customRole.count();

  console.log('Custom roles:', count);
}

main()
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect();
  });