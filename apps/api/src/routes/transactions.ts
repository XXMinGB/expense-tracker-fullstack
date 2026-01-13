import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authMiddleware, AuthRequest } from '../middlewares/auth';

const router = Router();
router.use(authMiddleware);

const createSchema = z.object({
  type: z.enum(['INCOME', 'EXPENSE']),
  amount: z.number().positive('金额必须大于0'),
  categoryId: z.string(),
  date: z.string(),
  note: z.string().optional(),
});

// 获取交易列表
router.get('/', async (req: AuthRequest, res) => {
  try {
    const { category, startDate, endDate, page = '1', limit = '20', month } = req.query;
    
    const where: any = { userId: req.userId };
    
    if (category && category !== 'all') {
      where.categoryId = category;
    }
    
    // 按月筛选
    if (month) {
      const date = new Date(month as string);
      const startOfMonth = new Date(date.getFullYear(), date.getMonth(), 1);
      const endOfMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59);
      where.date = { gte: startOfMonth, lte: endOfMonth };
    } else if (startDate || endDate) {
      where.date = {};
      if (startDate) where.date.gte = new Date(startDate as string);
      if (endDate) where.date.lte = new Date(endDate as string);
    }

    const skip = (parseInt(page as string) - 1) * parseInt(limit as string);
    
    const [transactions, total] = await Promise.all([
      prisma.transaction.findMany({
        where,
        include: { category: true },
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: parseInt(limit as string),
      }),
      prisma.transaction.count({ where }),
    ]);

    res.json({ data: transactions, total, page: parseInt(page as string), limit: parseInt(limit as string) });
  } catch (error) {
    res.status(500).json({ error: '获取交易列表失败' });
  }
});

// 创建交易
router.post('/', async (req: AuthRequest, res) => {
  try {
    const data = createSchema.parse(req.body);
    
    const transaction = await prisma.transaction.create({
      data: {
        type: data.type,
        amount: data.amount,
        date: new Date(data.date),
        note: data.note,
        userId: req.userId!,
        categoryId: data.categoryId,
      },
      include: { category: true },
    });

    res.status(201).json(transaction);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors[0].message });
    }
    res.status(500).json({ error: '创建交易失败' });
  }
});

// 删除交易
router.delete('/:id', async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    
    const transaction = await prisma.transaction.findFirst({
      where: { id, userId: req.userId },
    });
    
    if (!transaction) {
      return res.status(404).json({ error: '交易不存在' });
    }

    await prisma.transaction.delete({ where: { id } });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: '删除交易失败' });
  }
});

// 导出交易数据为CSV
router.get('/export', async (req: AuthRequest, res) => {
  try {
    const { month, year } = req.query;
    
    const where: any = { userId: req.userId };
    let filename = '交易记录';
    
    if (month) {
      const date = new Date(month as string);
      const startOfMonth = new Date(date.getFullYear(), date.getMonth(), 1);
      const endOfMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59);
      where.date = { gte: startOfMonth, lte: endOfMonth };
      filename = `${date.getFullYear()}年${date.getMonth() + 1}月交易记录`;
    } else if (year) {
      const y = parseInt(year as string);
      const startOfYear = new Date(y, 0, 1);
      const endOfYear = new Date(y, 11, 31, 23, 59, 59);
      where.date = { gte: startOfYear, lte: endOfYear };
      filename = `${y}年交易记录`;
    }

    const transactions = await prisma.transaction.findMany({
      where,
      include: { category: true },
      orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
    });

    // 生成CSV内容
    const BOM = '\uFEFF'; // UTF-8 BOM for Excel
    const headers = ['日期', '类型', '分类', '金额', '备注'];
    const rows = transactions.map(t => {
      const date = new Date(t.date).toLocaleDateString('zh-CN');
      const type = t.type === 'INCOME' ? '收入' : '支出';
      const category = t.category.name;
      const amount = t.amount.toFixed(2);
      const note = t.note || '';
      return [date, type, category, amount, note].map(v => `"${v}"`).join(',');
    });

    const csv = BOM + [headers.join(','), ...rows].join('\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(filename)}.csv"`);
    res.send(csv);
  } catch (error) {
    res.status(500).json({ error: '导出失败' });
  }
});

// 更新交易
router.put('/:id', async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const data = createSchema.parse(req.body);
    
    const transaction = await prisma.transaction.findFirst({
      where: { id, userId: req.userId },
    });
    
    if (!transaction) {
      return res.status(404).json({ error: '交易不存在' });
    }

    const updated = await prisma.transaction.update({
      where: { id },
      data: {
        type: data.type,
        amount: data.amount,
        date: new Date(data.date),
        note: data.note,
        categoryId: data.categoryId,
      },
      include: { category: true },
    });

    res.json(updated);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors[0].message });
    }
    res.status(500).json({ error: '更新交易失败' });
  }
});

export default router;
