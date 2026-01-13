interface PieChartData {
  name: string;
  icon: string;
  amount: number;
  color: string;
}

interface PieChartProps {
  data: PieChartData[];
  total: number;
}

const COLORS = [
  '#6366f1', '#8b5cf6', '#a855f7', '#d946ef',
  '#ec4899', '#f43f5e', '#ef4444', '#f97316',
  '#eab308', '#84cc16', '#22c55e', '#14b8a6',
];

export default function PieChart({ data, total }: PieChartProps) {
  if (!data.length || total === 0) {
    return (
      <div className="flex items-center justify-center h-48 text-gray-400">
        <div className="text-center">
          <p className="text-3xl mb-2">📊</p>
          <p className="text-sm">暂无数据</p>
        </div>
      </div>
    );
  }

  // 计算每个扇形的角度
  let currentAngle = -90; // 从顶部开始
  const segments = data.map((item, index) => {
    const percentage = (item.amount / total) * 100;
    const angle = (item.amount / total) * 360;
    const startAngle = currentAngle;
    currentAngle += angle;
    
    return {
      ...item,
      percentage,
      startAngle,
      endAngle: currentAngle,
      color: item.color || COLORS[index % COLORS.length],
    };
  });

  // 生成SVG路径
  const createArcPath = (startAngle: number, endAngle: number, radius: number) => {
    const start = polarToCartesian(50, 50, radius, endAngle);
    const end = polarToCartesian(50, 50, radius, startAngle);
    const largeArcFlag = endAngle - startAngle <= 180 ? 0 : 1;
    
    return [
      'M', 50, 50,
      'L', start.x, start.y,
      'A', radius, radius, 0, largeArcFlag, 0, end.x, end.y,
      'Z'
    ].join(' ');
  };

  const polarToCartesian = (cx: number, cy: number, r: number, angle: number) => {
    const rad = (angle * Math.PI) / 180;
    return {
      x: cx + r * Math.cos(rad),
      y: cy + r * Math.sin(rad),
    };
  };

  const formatCurrency = (n: number) => 
    '¥' + n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

  return (
    <div className="flex flex-col items-center">
      {/* 饼图 */}
      <div className="relative w-48 h-48 mb-4">
        <svg viewBox="0 0 100 100" className="w-full h-full transform -rotate-0">
          {segments.map((seg, i) => (
            <path
              key={i}
              d={createArcPath(seg.startAngle, seg.endAngle, 40)}
              fill={seg.color}
              className="transition-all duration-500 hover:opacity-80"
              style={{ 
                transformOrigin: '50% 50%',
                animation: `pieSlice 0.5s ease-out ${i * 0.1}s both`
              }}
            />
          ))}
          {/* 中心圆 */}
          <circle cx="50" cy="50" r="25" fill="white" />
        </svg>
        {/* 中心文字 */}
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="text-center">
            <p className="text-xs text-gray-400">总计</p>
            <p className="text-sm font-bold text-gray-700">{formatCurrency(total)}</p>
          </div>
        </div>
      </div>

      {/* 图例 */}
      <div className="w-full space-y-2">
        {segments.slice(0, 6).map((seg, i) => (
          <div 
            key={i} 
            className="flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-gray-50 transition-colors"
            style={{ animationDelay: `${i * 50}ms` }}
          >
            <div className="flex items-center gap-2">
              <div 
                className="w-3 h-3 rounded-full" 
                style={{ backgroundColor: seg.color }}
              />
              <span className="text-lg">{seg.icon}</span>
              <span className="text-sm text-gray-700">{seg.name}</span>
            </div>
            <div className="text-right">
              <span className="text-sm font-medium text-gray-900">
                {formatCurrency(seg.amount)}
              </span>
              <span className="text-xs text-gray-400 ml-2">
                {seg.percentage.toFixed(1)}%
              </span>
            </div>
          </div>
        ))}
        {segments.length > 6 && (
          <p className="text-xs text-gray-400 text-center">
            还有 {segments.length - 6} 个类别...
          </p>
        )}
      </div>
    </div>
  );
}

export { COLORS };
