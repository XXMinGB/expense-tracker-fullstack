import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { transactionsApi, categoriesApi, statisticsApi } from '../lib/api';
import { useAuthStore } from '../stores/auth';
import PieChart, { COLORS } from '../components/PieChart';

interface Category {
  id: string;
  name: string;
  icon: string;
  type: 'INCOME' | 'EXPENSE';
}

interface Transaction {
  id: string;
  type: 'INCOME' | 'EXPENSE';
  amount: number;
  date: string;
  note?: string;
  category: Category;
}

interface MonthlyData {
  month: number;
  income: number;
  expense: number;
  balance: number;
}

const MONTHS = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];

export default function Dashboard() {
  const now = new Date();
  const [currentYear, setCurrentYear] = useState(now.getFullYear());
  const [currentMonth, setCurrentMonth] = useState(now.getMonth());
  const [viewMode, setViewMode] = useState<'month' | 'year'>('month');
  const [showChart, setShowChart] = useState(false);
  const [chartType, setChartType] = useState<'EXPENSE' | 'INCOME'>('EXPENSE');
  const [isChartClosing, setIsChartClosing] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [isDatePickerClosing, setIsDatePickerClosing] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [type, setType] = useState<'INCOME' | 'EXPENSE'>('EXPENSE');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [lastUsedDate, setLastUsedDate] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [yearPage, setYearPage] = useState(1);
  const [isExporting, setIsExporting] = useState(false);
  const PAGE_SIZE = 7;
  const YEAR_PAGE_SIZE = 6;

  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  // 动态计算 monthKey
  const getMonthKey = (year: number, month: number) => 
    `${year}-${String(month + 1).padStart(2, '0')}`;

  // 获取当月/当年统计
  const { data: summary } = useQuery({
    queryKey: ['summary', viewMode, currentYear, currentMonth],
    queryFn: async () => {
      const key = getMonthKey(currentYear, currentMonth);
      console.log('Fetching summary for:', viewMode, key, currentYear);
      if (viewMode === 'month') {
        const res = await statisticsApi.summary({ month: key });
        return res.data;
      } else {
        const res = await statisticsApi.summary({ year: currentYear });
        return res.data;
      }
    },
    staleTime: 0,
    refetchOnMount: true,
  });

  // 获取年度月度数据（用于图表）
  const { data: monthlyData = [] } = useQuery({
    queryKey: ['monthly', currentYear],
    queryFn: async () => {
      console.log('Fetching monthly for year:', currentYear);
      const res = await statisticsApi.monthly(currentYear);
      return res.data;
    },
    enabled: viewMode === 'year',
    staleTime: 0,
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: () => categoriesApi.list().then((r) => r.data),
  });

  const { data: transactionsData } = useQuery({
    queryKey: ['transactions', currentYear, currentMonth],
    queryFn: async () => {
      const key = getMonthKey(currentYear, currentMonth);
      console.log('Fetching transactions for:', key);
      const res = await transactionsApi.list({ month: key });
      return res.data;
    },
    enabled: viewMode === 'month',
    staleTime: 0,
  });

  // 获取分类统计
  const { data: categoryStats = [] } = useQuery({
    queryKey: ['categoryStats', currentYear, currentMonth, chartType],
    queryFn: async () => {
      const key = getMonthKey(currentYear, currentMonth);
      const res = await statisticsApi.category({ month: key, type: chartType });
      return res.data;
    },
    enabled: showChart,
  });

  const createMutation = useMutation({
    mutationFn: transactionsApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['summary'] });
      queryClient.invalidateQueries({ queryKey: ['monthly'] });
      closeForm();
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Parameters<typeof transactionsApi.update>[1] }) =>
      transactionsApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['summary'] });
      queryClient.invalidateQueries({ queryKey: ['monthly'] });
      closeForm();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: transactionsApi.delete,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['summary'] });
      queryClient.invalidateQueries({ queryKey: ['monthly'] });
    },
  });

  const openForm = () => {
    setShowForm(true);
    setIsClosing(false);
    setEditingId(null);
    // 使用上次记住的日期，如果没有则用今天
    setDate(lastUsedDate || new Date().toISOString().split('T')[0]);
  };

  const openEditForm = (t: Transaction) => {
    setShowForm(true);
    setIsClosing(false);
    setEditingId(t.id);
    setType(t.type);
    setAmount(String(t.amount));
    setCategoryId(t.category.id);
    setDate(t.date.split('T')[0]);
    setNote(t.note || '');
  };

  const closeForm = () => {
    setIsClosing(true);
    setTimeout(() => {
      setShowForm(false);
      setIsClosing(false);
      setEditingId(null);
      setAmount('');
      setCategoryId('');
      setNote('');
      setType('EXPENSE');
      // 不重置 date，保留上次使用的日期
    }, 250);
  };

  const openDatePicker = () => {
    setShowDatePicker(true);
    setIsDatePickerClosing(false);
  };

  const closeDatePicker = () => {
    setIsDatePickerClosing(true);
    setTimeout(() => {
      setShowDatePicker(false);
      setIsDatePickerClosing(false);
    }, 250);
  };

  const openChart = () => {
    setShowChart(true);
    setIsChartClosing(false);
  };

  const closeChart = () => {
    setIsChartClosing(true);
    setTimeout(() => {
      setShowChart(false);
      setIsChartClosing(false);
    }, 250);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || !categoryId) return;
    
    const data = { type, amount: parseFloat(amount), categoryId, date, note };
    
    if (editingId) {
      // 编辑模式
      updateMutation.mutate({ id: editingId, data });
    } else {
      // 新增模式
      setLastUsedDate(date);
      createMutation.mutate(data);
    }
  };

  const handleDelete = (id: string) => {
    if (confirm('确定删除？')) deleteMutation.mutate(id);
  };

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const params = viewMode === 'month' 
        ? { month: getMonthKey(currentYear, currentMonth) }
        : { year: currentYear };
      
      const response = await transactionsApi.export(params);
      const blob = new Blob([response.data], { type: 'text/csv;charset=utf-8' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = viewMode === 'month' 
        ? `${currentYear}年${currentMonth + 1}月交易记录.csv`
        : `${currentYear}年交易记录.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      alert('导出失败，请重试');
    } finally {
      setIsExporting(false);
    }
  };

  const filteredCategories = categories.filter((c: Category) => c.type === type);
  const transactions: Transaction[] = transactionsData?.data || [];
  
  // 分页逻辑
  const totalPages = Math.ceil(transactions.length / PAGE_SIZE);
  const paginatedTransactions = transactions.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  // 切换月份时重置页码
  const handleMonthChange = (month: number) => {
    setCurrentMonth(month);
    setCurrentPage(1);
  };

  // 切换年份时重置年度页码
  const handleYearChange = (year: number) => {
    setCurrentYear(year);
    setYearPage(1);
  };

  // 年度分页逻辑
  const yearTotalPages = Math.ceil(monthlyData.length / YEAR_PAGE_SIZE);
  const paginatedMonthlyData = monthlyData.slice(
    (yearPage - 1) * YEAR_PAGE_SIZE,
    yearPage * YEAR_PAGE_SIZE
  );

  const formatCurrency = (n: number) => '¥' + n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return `${d.getMonth() + 1}/${d.getDate()}`;
  };

  // 计算图表最大值
  const chartMax = useMemo(() => {
    if (!monthlyData.length) return 1000;
    const max = Math.max(...monthlyData.map((d: MonthlyData) => Math.max(d.income, d.expense)));
    return max || 1000;
  }, [monthlyData]);

  const years = Array.from({ length: 5 }, (_, i) => now.getFullYear() - 2 + i);

  return (
    <div className="iphone-frame">
      {/* Status Bar Area */}
      <div className="h-11 bg-gradient-to-r from-indigo-500 to-purple-600" />

      {/* Header */}
      <header className="bg-gradient-to-r from-indigo-500 to-purple-600 px-4 pb-6 pt-2">
        <div className="flex justify-between items-center mb-3">
          <span className="text-white/80 text-sm">{user?.name || user?.email}</span>
          <button onClick={logout} className="text-white/80 text-sm ios-press">退出</button>
        </div>

        {/* Date Selector */}
        <div className="flex items-center justify-between mb-4">
          <button
            onClick={openDatePicker}
            className="flex items-center gap-2 text-white ios-press"
          >
            <span className="text-lg font-semibold">
              {viewMode === 'month' ? `${currentYear}年${currentMonth + 1}月` : `${currentYear}年`}
            </span>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          <button
            onClick={handleExport}
            disabled={isExporting}
            className="flex items-center gap-1 text-white/80 text-sm ios-press disabled:opacity-50"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            {isExporting ? '导出中...' : '导出'}
          </button>
        </div>
        
        {/* Balance Card */}
        <div className="text-center text-white">
          <p className="text-sm opacity-80 mb-1">
            {viewMode === 'month' ? '本月余额' : '年度余额'}
          </p>
          <p className="text-4xl font-bold tracking-tight animate-fade-in" key={`${viewMode}-${currentYear}-${currentMonth}`}>
            {formatCurrency(summary?.balance || 0)}
          </p>
        </div>
        
        {/* Income/Expense Row */}
        <div className="flex justify-around mt-6">
          <button 
            onClick={() => { setChartType('INCOME'); openChart(); }}
            className="text-center ios-press flex-1"
          >
            <p className="text-white/70 text-xs mb-1">收入</p>
            <p className="text-white text-lg font-semibold">
              +{formatCurrency(summary?.totalIncome || 0).slice(1)}
            </p>
          </button>
          <div className="w-px bg-white/20" />
          <button 
            onClick={() => { setChartType('EXPENSE'); openChart(); }}
            className="text-center ios-press flex-1"
          >
            <p className="text-white/70 text-xs mb-1">支出</p>
            <p className="text-white text-lg font-semibold">
              -{formatCurrency(summary?.totalExpense || 0).slice(1)}
            </p>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="px-4 -mt-4 pb-24">
        {/* View Mode Toggle */}
        <div className="ios-card p-1 flex gap-1 mb-4">
          <button
            onClick={() => setViewMode('month')}
            className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${
              viewMode === 'month' ? 'bg-indigo-500 text-white' : 'text-gray-500'
            }`}
          >
            月度
          </button>
          <button
            onClick={() => setViewMode('year')}
            className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${
              viewMode === 'year' ? 'bg-indigo-500 text-white' : 'text-gray-500'
            }`}
          >
            年度
          </button>
        </div>

        {/* Year Chart (when in year mode) */}
        {viewMode === 'year' && monthlyData.length > 0 && (
          <div className="ios-card p-4 mb-4 animate-fade-in" key={`chart-${currentYear}`}>
            <h3 className="text-sm font-medium text-gray-700 mb-4">{currentYear}年月度收支趋势</h3>
            <div className="flex items-end gap-1 h-32">
              {monthlyData.map((d: MonthlyData) => (
                <div key={d.month} className="flex-1 flex flex-col items-center gap-1">
                  <div className="w-full flex gap-0.5 items-end h-24">
                    <div
                      className="flex-1 bg-green-400 rounded-t transition-all duration-500"
                      style={{ height: `${chartMax > 0 ? (d.income / chartMax) * 100 : 0}%`, minHeight: d.income > 0 ? '4px' : '0' }}
                    />
                    <div
                      className="flex-1 bg-red-400 rounded-t transition-all duration-500"
                      style={{ height: `${chartMax > 0 ? (d.expense / chartMax) * 100 : 0}%`, minHeight: d.expense > 0 ? '4px' : '0' }}
                    />
                  </div>
                  <span className="text-[10px] text-gray-400">{d.month + 1}</span>
                </div>
              ))}
            </div>
            <div className="flex justify-center gap-4 mt-3">
              <div className="flex items-center gap-1">
                <div className="w-3 h-3 bg-green-400 rounded" />
                <span className="text-xs text-gray-500">收入</span>
              </div>
              <div className="flex items-center gap-1">
                <div className="w-3 h-3 bg-red-400 rounded" />
                <span className="text-xs text-gray-500">支出</span>
              </div>
            </div>
          </div>
        )}

        {/* Quick Add Button - 只在月度视图显示 */}
        {viewMode === 'month' && (
          <button
            onClick={openForm}
            className="w-full ios-card p-4 flex items-center justify-center gap-2 text-indigo-500 font-semibold ios-press mb-4"
          >
            <span className="text-2xl">+</span>
            <span>记一笔</span>
          </button>
        )}

        {/* Transaction List (month mode) */}
        {viewMode === 'month' && (
          <div className="ios-list animate-fade-in">
            <div className="px-4 py-3 bg-gray-50/80 flex justify-between items-center">
              <span className="text-xs text-gray-500 font-medium">
                {currentMonth + 1}月记录 ({transactions.length}笔)
              </span>
              {totalPages > 1 && (
                <span className="text-xs text-gray-400">
                  {currentPage}/{totalPages}页
                </span>
              )}
            </div>
            
            {transactions.length === 0 ? (
              <div className="py-12 text-center text-gray-400">
                <p className="text-4xl mb-2">📝</p>
                <p className="text-sm">本月暂无记录</p>
              </div>
            ) : (
              <>
                {paginatedTransactions.map((t, index) => (
                  <div 
                    key={t.id} 
                    className="ios-list-item flex items-center animate-fade-in"
                    style={{ animationDelay: `${index * 30}ms` }}
                  >
                    <div 
                      className="flex items-center flex-1 min-w-0 cursor-pointer ios-press"
                      onClick={() => openEditForm(t)}
                    >
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center text-lg mr-3 ${
                        t.type === 'INCOME' ? 'bg-green-50' : 'bg-red-50'
                      }`}>
                        {t.category.icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-gray-900 text-[15px]">{t.category.name}</p>
                        <p className="text-xs text-gray-400 truncate">
                          {formatDate(t.date)}{t.note && ` · ${t.note}`}
                        </p>
                      </div>
                      <p className={`font-semibold text-[15px] mr-2 ${
                        t.type === 'INCOME' ? 'text-green-500' : 'text-red-500'
                      }`}>
                        {t.type === 'INCOME' ? '+' : '-'}{formatCurrency(t.amount).slice(1)}
                      </p>
                    </div>
                    <button
                      onClick={() => handleDelete(t.id)}
                      className="w-8 h-8 text-gray-300 hover:text-red-500 text-xl ios-press"
                    >
                      ×
                    </button>
                  </div>
                ))}
                
                {/* 分页控件 */}
                {totalPages > 1 && (
                  <div className="flex items-center justify-center gap-4 py-4 border-t border-gray-100">
                    <button
                      onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                      disabled={currentPage === 1}
                      className="px-4 py-2 text-sm font-medium text-indigo-500 disabled:text-gray-300 ios-press"
                    >
                      上一页
                    </button>
                    <div className="flex gap-1">
                      {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                        <button
                          key={page}
                          onClick={() => setCurrentPage(page)}
                          className={`w-8 h-8 rounded-full text-sm font-medium transition-all ios-press ${
                            currentPage === page
                              ? 'bg-indigo-500 text-white'
                              : 'text-gray-500 hover:bg-gray-100'
                          }`}
                        >
                          {page}
                        </button>
                      ))}
                    </div>
                    <button
                      onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                      disabled={currentPage === totalPages}
                      className="px-4 py-2 text-sm font-medium text-indigo-500 disabled:text-gray-300 ios-press"
                    >
                      下一页
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Monthly Summary List (year mode) */}
        {viewMode === 'year' && monthlyData.length > 0 && (
          <div className="ios-list animate-fade-in" key={`list-${currentYear}`}>
            <div className="px-4 py-3 bg-gray-50/80 flex justify-between items-center">
              <span className="text-xs text-gray-500 font-medium">{currentYear}年各月汇总</span>
              {yearTotalPages > 1 && (
                <span className="text-xs text-gray-400">
                  {yearPage}/{yearTotalPages}页
                </span>
              )}
            </div>
            {paginatedMonthlyData.map((d: MonthlyData) => (
              <button
                key={d.month}
                onClick={() => {
                  handleMonthChange(d.month);
                  setViewMode('month');
                }}
                className="ios-list-item flex items-center w-full text-left ios-press"
              >
                <div className="w-10 h-10 rounded-full bg-indigo-50 flex items-center justify-center text-indigo-500 font-semibold mr-3">
                  {d.month + 1}
                </div>
                <div className="flex-1">
                  <p className="font-medium text-gray-900">{MONTHS[d.month]}</p>
                  <p className="text-xs text-gray-400">
                    收入 {formatCurrency(d.income)} · 支出 {formatCurrency(d.expense)}
                  </p>
                </div>
                <p className={`font-semibold ${d.balance >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                  {d.balance >= 0 ? '+' : ''}{formatCurrency(d.balance).slice(1)}
                </p>
                <svg className="w-4 h-4 text-gray-300 ml-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            ))}
            
            {/* 年度分页控件 */}
            {yearTotalPages > 1 && (
              <div className="flex items-center justify-center gap-4 py-4 border-t border-gray-100">
                <button
                  onClick={() => setYearPage(p => Math.max(1, p - 1))}
                  disabled={yearPage === 1}
                  className="px-4 py-2 text-sm font-medium text-indigo-500 disabled:text-gray-300 ios-press"
                >
                  上一页
                </button>
                <div className="flex gap-1">
                  {Array.from({ length: yearTotalPages }, (_, i) => i + 1).map(page => (
                    <button
                      key={page}
                      onClick={() => setYearPage(page)}
                      className={`w-8 h-8 rounded-full text-sm font-medium transition-all ios-press ${
                        yearPage === page
                          ? 'bg-indigo-500 text-white'
                          : 'text-gray-500 hover:bg-gray-100'
                      }`}
                    >
                      {page}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => setYearPage(p => Math.min(yearTotalPages, p + 1))}
                  disabled={yearPage === yearTotalPages}
                  className="px-4 py-2 text-sm font-medium text-indigo-500 disabled:text-gray-300 ios-press"
                >
                  下一页
                </button>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Date Picker Modal */}
      {showDatePicker && (
        <div 
          className={`fixed inset-0 z-50 ${isDatePickerClosing ? 'animate-fade-out' : 'animate-fade-in'}`}
          onClick={closeDatePicker}
        >
          <div className="absolute inset-0 bg-black/40" />
          <div 
            className={`absolute bottom-0 left-0 right-0 bg-white rounded-t-3xl max-w-[390px] mx-auto ${
              isDatePickerClosing ? 'animate-slide-down' : 'animate-slide-up'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-center pt-3 pb-2">
              <div className="w-10 h-1 bg-gray-300 rounded-full" />
            </div>
            
            <div className="px-4 pb-8">
              <h3 className="text-lg font-semibold text-center mb-4">选择时间</h3>
              
              {/* Year Selector */}
              <div className="mb-4">
                <p className="text-xs text-gray-500 mb-2">年份</p>
                <div className="flex gap-2 overflow-x-auto pb-2">
                  {years.map((y) => (
                    <button
                      key={y}
                      onClick={() => handleYearChange(y)}
                      className={`px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-all ios-press ${
                        currentYear === y
                          ? 'bg-indigo-500 text-white'
                          : 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {y}年
                    </button>
                  ))}
                </div>
              </div>

              {/* Month Selector */}
              <div className="mb-6">
                <p className="text-xs text-gray-500 mb-2">月份</p>
                <div className="grid grid-cols-4 gap-2">
                  {MONTHS.map((m, i) => (
                    <button
                      key={i}
                      onClick={() => {
                        handleMonthChange(i);
                        setViewMode('month');
                        closeDatePicker();
                      }}
                      className={`py-3 rounded-xl text-sm font-medium transition-all ios-press ${
                        currentMonth === i && viewMode === 'month'
                          ? 'bg-indigo-500 text-white'
                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              {/* View Year Button */}
              <button
                onClick={() => {
                  setViewMode('year');
                  closeDatePicker();
                }}
                className="w-full py-3 bg-gray-100 text-gray-700 rounded-xl font-medium ios-press"
              >
                查看{currentYear}年全年
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Form Modal */}
      {showForm && (
        <div 
          className={`fixed inset-0 z-50 ${isClosing ? 'animate-fade-out' : 'animate-fade-in'}`} 
          onClick={closeForm}
        >
          <div className="absolute inset-0 bg-black/40" />
          <div 
            className={`absolute bottom-0 left-0 right-0 bg-gray-100 rounded-t-3xl max-w-[390px] mx-auto ${
              isClosing ? 'animate-slide-down' : 'animate-slide-up'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Handle */}
            <div className="flex justify-center pt-3 pb-2">
              <div className="w-10 h-1 bg-gray-300 rounded-full" />
            </div>
            
            <h3 className="text-center font-semibold text-gray-800 mb-2">
              {editingId ? '编辑记录' : '记一笔'}
            </h3>
            
            <form onSubmit={handleSubmit} className="px-4 pb-8">
              {/* Type Toggle */}
              <div className="flex gap-2 mb-4 p-1 bg-gray-200 rounded-lg">
                <button
                  type="button"
                  onClick={() => setType('EXPENSE')}
                  className={`flex-1 py-2 rounded-md text-sm font-medium transition-all ${
                    type === 'EXPENSE' ? 'bg-white text-red-500 shadow-sm' : 'text-gray-500'
                  }`}
                >
                  支出
                </button>
                <button
                  type="button"
                  onClick={() => setType('INCOME')}
                  className={`flex-1 py-2 rounded-md text-sm font-medium transition-all ${
                    type === 'INCOME' ? 'bg-white text-green-500 shadow-sm' : 'text-gray-500'
                  }`}
                >
                  收入
                </button>
              </div>

              {/* Amount */}
              <div className="ios-card mb-3">
                <input
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  step="0.01"
                  min="0.01"
                  required
                  className="ios-input text-2xl font-bold text-center"
                />
              </div>

              {/* Category Grid */}
              <div className="ios-card p-3 mb-3">
                <p className="text-xs text-gray-500 mb-2 px-1">选择类别</p>
                <div className="grid grid-cols-4 gap-2">
                  {filteredCategories.map((c: Category) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setCategoryId(c.id)}
                      className={`p-2 rounded-xl text-center transition-all ios-press ${
                        categoryId === c.id
                          ? 'bg-indigo-50 ring-2 ring-indigo-500'
                          : 'bg-gray-50 hover:bg-gray-100'
                      }`}
                    >
                      <span className="text-xl block">{c.icon}</span>
                      <span className="text-[10px] text-gray-600 mt-1 block truncate">{c.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Date & Note */}
              <div className="ios-card mb-4 divide-y divide-gray-100">
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                  className="ios-input border-0"
                />
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="添加备注..."
                  className="ios-input border-0"
                />
              </div>

              {/* Buttons */}
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={closeForm}
                  className="ios-btn bg-gray-200 text-gray-700 ios-press"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={(createMutation.isPending || updateMutation.isPending) || !amount || !categoryId}
                  className="ios-btn ios-btn-primary ios-press disabled:opacity-50"
                >
                  {(createMutation.isPending || updateMutation.isPending) ? '保存中...' : (editingId ? '更新' : '保存')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Pie Chart Modal */}
      {showChart && (
        <div 
          className={`fixed inset-0 z-50 ${isChartClosing ? 'animate-fade-out' : 'animate-fade-in'}`}
          onClick={closeChart}
        >
          <div className="absolute inset-0 bg-black/40" />
          <div 
            className={`absolute bottom-0 left-0 right-0 bg-white rounded-t-3xl max-w-[390px] mx-auto ${
              isChartClosing ? 'animate-slide-down' : 'animate-slide-up'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-center pt-3 pb-2">
              <div className="w-10 h-1 bg-gray-300 rounded-full" />
            </div>
            
            <div className="px-4 pb-8">
              <h3 className="text-lg font-semibold text-center mb-2">
                {currentMonth + 1}月{chartType === 'EXPENSE' ? '支出' : '收入'}分析
              </h3>
              
              {/* Type Toggle */}
              <div className="flex gap-2 mb-4 p-1 bg-gray-100 rounded-lg">
                <button
                  onClick={() => setChartType('EXPENSE')}
                  className={`flex-1 py-2 rounded-md text-sm font-medium transition-all ${
                    chartType === 'EXPENSE' ? 'bg-white text-red-500 shadow-sm' : 'text-gray-500'
                  }`}
                >
                  支出
                </button>
                <button
                  onClick={() => setChartType('INCOME')}
                  className={`flex-1 py-2 rounded-md text-sm font-medium transition-all ${
                    chartType === 'INCOME' ? 'bg-white text-green-500 shadow-sm' : 'text-gray-500'
                  }`}
                >
                  收入
                </button>
              </div>

              {/* Pie Chart */}
              <PieChart 
                data={categoryStats.map((item: { name: string; icon: string; amount: number }, i: number) => ({
                  ...item,
                  color: COLORS[i % COLORS.length],
                }))}
                total={chartType === 'EXPENSE' ? (summary?.totalExpense || 0) : (summary?.totalIncome || 0)}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
