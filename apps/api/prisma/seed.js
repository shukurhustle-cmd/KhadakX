const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function main() {
  const existing = await prisma.business.findFirst({ where: { name: 'KhadakX Demo Restaurant' } });
  if (existing) {
    console.log('Demo business already exists:', existing.id);
    return;
  }

  const business = await prisma.business.create({
    data: {
      name: 'KhadakX Demo Restaurant',
      industry: 'restaurant',
      description: 'A demo restaurant running on the KhadakX vertical OS.',
      website: 'https://khadakx-web-app.onrender.com',
      phone: '+918790153319',
      city: 'Hyderabad',
      country: 'India',
      entitlements: {
        create: [
          { module: 'myarea', status: 'ACTIVE' },
          { module: 'adforge', status: 'ACTIVE' },
        ],
      },
      blueprints: {
        create: [{ version: 1, payload: { source: 'seed', theme: 'default' } }],
      },
      menuItems: {
        create: [
          { name: 'Butter Chicken', price: 450, category: 'Main Course', description: 'Slow-cooked tomato gravy' },
          { name: 'Paneer Tikka', price: 350, category: 'Starters', description: 'Charred cottage cheese skewers' },
          { name: 'Garlic Naan', price: 80, category: 'Breads' },
          { name: 'Mango Lassi', price: 120, category: 'Beverages' },
        ],
      },
    },
    include: { menuItems: true },
  });

  console.log('Seeded demo business:', business.id);
  console.log('Menu items:', business.menuItems.map((i) => i.name).join(', '));
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
