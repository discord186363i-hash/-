import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { manwon, pct, won } from '../lib/format.js'
import { FoldCard } from './controls.jsx'

export const PARTS = [
  { key: 'principal', label: '내가 넣은 원금', color: 'var(--color-principal)' },
  { key: 'contribution', label: '정부기여금', color: 'var(--color-contribution)' },
  { key: 'interest', label: '비과세 이자', color: 'var(--color-interest)' },
]

const Dot = ({ color }) => <span aria-hidden="true" className="mr-2 inline-block size-3 rounded-sm" style={{ background: color }} />

export function Breakdown({ result }) {
  const share = (key) => (result.total ? (result[key] / result.total) * 100 : 0)
  return (
    <section className="card">
      <h3 className="h2">무엇으로 채워지나요?</h3>
      <div className="mt-4 flex h-6 gap-0.5" role="img" aria-label={PARTS.map((p) => `${p.label} ${pct(share(p.key))}`).join(', ')}>
        {PARTS.filter((p) => result[p.key] > 0).map((p) => (
          <div key={p.key} title={`${p.label} ${won(result[p.key])}`} className="first:rounded-l-sm last:rounded-r-sm" style={{ width: `${share(p.key)}%`, background: p.color }} />
        ))}
      </div>
      <table className="num mt-4 w-full">
        <thead className="sr-only"><tr><th>구성</th><th>금액</th><th>비율</th></tr></thead>
        <tbody>
          {PARTS.map((p) => (
            <tr key={p.key} className="border-b border-line">
              <th scope="row" className="py-3 text-left font-normal"><Dot color={p.color} />{p.label}</th>
              <td className="py-3 text-right font-semibold">{won(result[p.key])}</td>
              <td className="w-16 py-3 text-right text-sub">{pct(share(p.key))}</td>
            </tr>
          ))}
          <tr className="font-bold"><th scope="row" className="py-3 text-left">합계</th><td className="py-3 text-right">{won(result.total)}</td><td className="py-3 text-right text-sub">100%</td></tr>
        </tbody>
      </table>
    </section>
  )
}

function Tip({ active, payload }) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload
  return (
    <div className="num rounded-xl border border-line bg-white p-3 text-sm shadow-lg">
      <p className="mb-1 font-bold">{row.month}개월째</p>
      {PARTS.map((p) => <p key={p.key} className="flex justify-between gap-4"><span><Dot color={p.color} />{p.label}</span><span>{manwon(row[p.key])}</span></p>)}
      <p className="mt-1 flex justify-between gap-4 border-t border-line pt-1 font-bold"><span>합계</span><span>{manwon(row.total)}</span></p>
    </div>
  )
}

const man = (v) => Math.round(v / 10000).toLocaleString()

export function Timeline({ rows }) {
  const axis = { fontSize: 13, fill: '#52607a' }
  return (
    <FoldCard title="매달 이렇게 쌓여요" sub="36개월 동안 늘어나는 금액을 그래프와 표로 보여 드려요.">
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">{PARTS.map((p) => <li key={p.key}><Dot color={p.color} />{p.label}</li>)}</ul>
      <div className="mt-3 h-64 sm:h-72">
        <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1} initialDimension={{ width: 320, height: 256 }}>
          <AreaChart data={rows} margin={{ top: 8, right: 14, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="#e6eaf0" />
            <XAxis dataKey="month" type="number" domain={[0, rows.length - 1]} ticks={[0, 12, 24, 36]} tickFormatter={(m) => (m ? `${m}개월` : '시작')} tick={axis} tickLine={false} axisLine={{ stroke: '#dbe1ea' }} />
            <YAxis tickFormatter={(v) => `${Math.round(v / 10000).toLocaleString()}만`} tick={axis} tickLine={false} axisLine={false} width={58} />
            <Tooltip content={<Tip />} cursor={{ stroke: '#52607a' }} />
            {PARTS.map((p) => <Area key={p.key} dataKey={p.key} name={p.label} stackId="a" stroke={p.color} fill={p.color} strokeWidth={2} fillOpacity={0.75} isAnimationActive={false} />)}
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-2">
        <summary className="min-h-11 content-center text-brand">6개월 단위 표로 보기 (단위: 만 원)</summary>
        <div>
          <table className="num w-full text-right text-sm">
            <thead><tr className="border-b border-line text-sub"><th className="py-2 text-left">기간</th><th>원금</th><th>기여금</th><th>이자</th><th>합계</th></tr></thead>
            <tbody>{rows.filter((r) => r.month && r.month % 6 === 0).map((r) => (
              <tr key={r.month} className="border-b border-line"><th className="py-2 text-left font-normal">{r.month}개월</th><td>{man(r.principal)}</td><td>{man(r.contribution)}</td><td>{man(r.interest)}</td><td className="font-bold">{man(r.total)}</td></tr>
            ))}</tbody>
          </table>
        </div>
      </details>
      <p className="mt-2 text-sm text-sub">만기까지 유지할 때 붙을 이자를 달마다 나눠 보여 드려요. 중간에 해지하면 이 금액을 받지 못해요.</p>
    </FoldCard>
  )
}
