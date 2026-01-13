import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const defaultCategories = [
  { name: '餐饮', icon: '🍜', type: 'EXPENSE' },
  { name: '交通', icon: '🚗', type: 'EXPENSE' },
  { name: '购物', icon: '🛒', type: 'EXPENSE' },
  { name: '娱乐', icon: '🎮', type: 'EXPENSE' },
  { name: '居住', icon: '🏠', type: 'EXPENSE' },
  { name: '医疗', icon: '💊', type: 'EXPENSE' },
  { name: '教育', icon: '📚', type: 'EXPENSE' },
  { name: '其他', icon: '📦', type: 'EXPENSE' },
  { name: '工资', icon: '💼', type: 'INCOME' },
  { name: '奖金', icon: '🎁', type: 'INCOME' },
  { name: '投资', icon: '📈', type: 'INCOME' },
  { name: '兼职', icon: '💪', type: 'INCOME' },
  { name: '礼金', icon: '🧧', type: 'INCOME' },
  { name: '其他收入', icon: '💰', type: 'INCOME' },
];

async function main() {
  console.log('Seeding default categories...');
  
  for (const category of defaultCategories) {
    const existing = await prisma.category.findFirst({
      where: { name: category.name, type: category.type, isDefault: true }
    });
    if (!existing) {
      await prisma.category.create({
        data: { ...category, isDefault: true }
      });
    }
  }
  
  console.log('Seeding completed!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
