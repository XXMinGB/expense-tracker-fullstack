import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { authMiddleware, AuthRequest } from '../middlewares/auth';

const router = Router();
router.use(authMiddleware);

// 获取总览统计
router.get('/summary', async (req: AuthRequest, res) => {
  try {
    const { month, year } = req.query;
    const now = new Date();
    
    // 计算当前时间段的收入和支出
    const periodWhere: any = { userId: req.userId };
    
    // 计算余额截止日期（取时间段结束日期和今天的较小值）
    let balanceEndDate: Date;
    
    // 按月筛选
    if (month) {
      const date = new Date(month as string);
      const startOfMonth = new Date(date.getFullYear(), date.getMonth(), 1);
      const endOfMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59);
      periodWhere.date = { gte: startOfMonth, lte: endOfMonth };
      
      // 余额截止日期：月末或今天（取较小值）
      balanceEndDate = endOfMonth < now ? endOfMonth : now;
    }
    // 按年筛选
    else if (year) {
      const y = parseInt(year as string);
      const startOfYear = new Date(y, 0, 1);
      const endOfYear = new Date(y, 11, 31, 23, 59, 59);
      periodWhere.date = { gte: startOfYear, lte: endOfYear };
      
      // 余额截止日期：年末或今天（取较小值）
      balanceEndDate = endOfYear < now ? endOfYear : now;
    } else {
      balanceEndDate = now;
    }

    // 获取当前时间段的交易（用于计算本期收入/支出）
    const periodTransactions = await prisma.transaction.findMany({ where: periodWhere });

    let totalIncome = 0;
    let totalExpense = 0;

    periodTransactions.forEach((t) => {
      if (t.type === 'INCOME') {
        totalIncome += t.amount;
      } else {
        totalExpense += t.amount;
      }
    });

    // 计算累计余额（从开始到截止日期的所有交易）
    const allTransactions = await prisma.transaction.findMany({
      where: {
        userId: req.userId,
        date: { lte: balanceEndDate },
      },
    });

    let cumulativeBalance = 0;
    allTransactions.forEach((t) => {
      if (t.type === 'INCOME') {
        cumulativeBalance += t.amount;
      } else {
        cumulativeBalance -= t.amount;
      }
    });

    res.json({
      balance: cumulativeBalance,  // 累计余额（到截止日期）
      totalIncome,                  // 当前时间段收入
      totalExpense,                 // 当前时间段支出
      transactionCount: periodTransactions.length,
    });
  } catch (error) {
    res.status(500).json({ error: '获取统计失败' });
  }
});

// 获取月度统计（按月分组）
router.get('/monthly', async (req: AuthRequest, res) => {
  try {
    const { year } = req.query;
    const y = year ? parseInt(year as string) : new Date().getFullYear();
    
    const startOfYear = new Date(y, 0, 1);
    const endOfYear = new Date(y, 11, 31, 23, 59, 59);

    const transactions = await prisma.transaction.findMany({
      where: {
        userId: req.userId,
        date: { gte: startOfYear, lte: endOfYear },
      },
    });

    // 按月分组
    const monthlyData: { [key: number]: { income: number; expense: number } } = {};
    for (let i = 0; i < 12; i++) {
      monthlyData[i] = { income: 0, expense: 0 };
    }

    transactions.forEach((t) => {
      const month = new Date(t.date).getMonth();
      if (t.type === 'INCOME') {
        monthlyData[month].income += t.amount;
      } else {
        monthlyData[month].expense += t.amount;
      }
    });

    const result = Object.entries(monthlyData).map(([month, data]) => ({
      month: parseInt(month),
      income: data.income,
      expense: data.expense,
      balance: data.income - data.expense,
    }));

    res.json(result);
  } catch (error) {
    res.status(500).json({ error: '获取月度统计失败' });
  }
});

// 获取分类统计
router.get('/category', async (req: AuthRequest, res) => {
  try {
    const { type = 'EXPENSE', month } = req.query;
    
    const where: any = { userId: req.userId, type };
    
    if (month) {
      const date = new Date(month as string);
      const startOfMonth = new Date(date.getFullYear(), date.getMonth(), 1);
      const endOfMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0);
      where.date = { gte: startOfMonth, lte: endOfMonth };
    }

    const transactions = await prisma.transaction.findMany({
      where,
      include: { category: true },
    });

    const categoryMap = new Map<string, { name: string; icon: string; amount: number }>();
    
    transactions.forEach((t) => {
      const key = t.categoryId;
      const existing = categoryMap.get(key);
      if (existing) {
        existing.amount += t.amount;
      } else {
        categoryMap.set(key, {
          name: t.category.name,
          icon: t.category.icon,
          amount: t.amount,
        });
      }
    });

    const result = Array.from(categoryMap.values()).sort((a, b) => b.amount - a.amount);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: '获取分类统计失败' });
  }
});

export default router;
