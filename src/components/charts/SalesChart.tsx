import { ResponsiveContainer, BarChart, XAxis, YAxis, Tooltip, Bar, CartesianGrid } from 'recharts'

interface SalesPoint {
  name: string
  value: number
}

interface SalesChartProps {
  data: SalesPoint[]
}

export function SalesChart({ data }: SalesChartProps) {
  return (
    <div className="h-[240px] rounded-lg border border-white/55 bg-paper-parchment p-3 shadow-paper-3 sm:h-[280px] sm:rounded-xl sm:p-4 lg:h-[300px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <defs>
            <linearGradient id="bar3d" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#e0f2fe" />
              <stop offset="50%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#0369a1" />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#0f172a33" />
          <XAxis dataKey="name" stroke="#0f172a" />
          <YAxis stroke="#0f172a" />
          <Tooltip
            contentStyle={{
              background: 'rgba(255,255,255,0.85)',
              border: '1px solid rgba(255,255,255,0.6)',
              borderRadius: 8,
              boxShadow: '0 10px 24px rgba(6,26,48,0.22)',
            }}
          />
          <Bar dataKey="value" fill="url(#bar3d)" radius={[8, 8, 3, 3]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
