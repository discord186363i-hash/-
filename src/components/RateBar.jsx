import { pct2, pp } from '../lib/format.js'

// 색은 조건마다 고정 (체크를 바꿔도 같은 조건은 같은 색)
const COLORS = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647']
const BASE = '#5b6b86'

/** 기본금리 위에 우대조건이 하나씩 쌓이는 가로 막대. 한도를 넘친 부분은 빗금 */
export default function RateBar({ bank, result, max }) {
  const color = (x) => COLORS[bank.conditions.indexOf(x) % COLORS.length]
  const used = result.items.filter((i) => i.applied > 0)
  const parts = [{ key: 'base', name: '기본금리', v: result.base, color: BASE, text: pct2(result.base) }, ...used.map((i) => ({ key: i.x.id, name: i.x.name, v: i.applied, color: color(i.x), text: `+${pp(i.applied)}` }))]
  const w = (v) => `${(v / max) * 100}%`
  return (
    <figure className="num mt-4">
      <div className="flex h-9 gap-0.5 overflow-hidden rounded-r-sm bg-line" role="img" aria-label={`${parts.map((p) => `${p.name} ${p.text}`).join(', ')}, 합계 연 ${pct2(result.rate)}`}>
        {parts.map((p) => <div key={p.key} title={`${p.name} ${p.text}`} style={{ width: w(p.v), background: p.color }} />)}
        {result.over > 0 && <div title={`한도를 넘어 적용되지 않음 ${pp(result.over)}`} style={{ width: w(result.over), background: 'repeating-linear-gradient(135deg, #9aa5b8 0 3px, #fff 3px 7px)' }} />}
      </div>
      <div className="mt-1 flex justify-between text-sm text-sub" aria-hidden="true"><span>0%</span><span>{pct2(max)}</span></div>
      <figcaption>
        <ul className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1.5">
          {parts.map((p, i) => (
            <li key={p.key} className="flex items-center gap-1.5">{i > 0 && <span aria-hidden="true" className="text-sub">+</span>}<span aria-hidden="true" className="size-3 shrink-0 rounded-sm" style={{ background: p.color }} />{p.name} <strong>{p.text}</strong></li>
          ))}
          <li className="font-bold"><span aria-hidden="true" className="font-normal text-sub">= </span>총 연 {pct2(result.rate)}</li>
        </ul>
        {result.over > 0 && <p className="mt-2 flex items-center gap-1.5 text-sub"><span aria-hidden="true" className="size-3 shrink-0 rounded-sm" style={{ background: 'repeating-linear-gradient(135deg, #9aa5b8 0 2px, #fff 2px 4px)' }} />빗금: 한도를 넘어 적용되지 않는 {pp(result.over)}</p>}
      </figcaption>
    </figure>
  )
}
