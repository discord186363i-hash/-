import { maxMonthsFor, usedMonths } from '../lib/plan.js'
import { won } from '../lib/format.js'
import { Choice, NumberInput, SliderField } from './controls.jsx'

/** 천 원 단위까지 보이는 '만 원' 표기 */
const man = (v) => `${(v / 10000).toLocaleString('ko-KR', { maximumFractionDigits: 1 })}만 원`
const range = (r) => (r.start === r.end ? `${r.start}개월째` : `${r.start}~${r.end}개월`)

export default function SegmentPlanner({ plan, resolved, term, cap, onChange }) {
  const { segments, last } = plan
  const { rows, target, unused } = resolved
  const lastRow = rows.at(-1)
  const room = term - 1 - usedMonths(segments)
  const setSegment = (i, patch) => onChange({ ...plan, segments: segments.map((s, j) => (j === i ? { ...s, ...patch } : s)) })
  const setLast = (patch) => onChange({ ...plan, last: { ...last, ...patch } })
  const maxTotal = (cap * term) / 10000

  return (
    <div className="space-y-4">
      <PlanBar rows={rows} cap={cap} term={term} />

      {segments.map((s, i) => (
        <section key={i} aria-label={`${i + 1}구간`} className="rounded-xl border border-line p-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-bold">{i + 1}구간 <span className="num font-normal text-sub">{range(rows[i])}</span></h3>
            <button type="button" aria-label={`${i + 1}구간 삭제`} onClick={() => onChange({ ...plan, segments: segments.filter((_, j) => j !== i) })} className="-mr-2 min-h-11 px-3 text-sub underline underline-offset-4">삭제</button>
          </div>
          <div className="mt-2 space-y-4">
            <SliderField id={`seg-months-${i}`} label="기간" unit="개월" value={s.months} min={1} max={maxMonthsFor(segments, i, term)} step={1} onChange={(months) => setSegment(i, { months })} />
            <SliderField id={`seg-amount-${i}`} label="월 납입액" unit="만 원" value={s.amount / 10000} min={0} max={cap / 10000} step={0.1} sliderStep={1} onChange={(v) => setSegment(i, { amount: Math.round(v * 10000) })} />
          </div>
        </section>
      ))}

      <button type="button" disabled={room < 1} onClick={() => onChange({ ...plan, segments: [...segments, { months: Math.min(6, room), amount: 300000 }] })}
        className="min-h-12 w-full rounded-xl border border-dashed border-brand font-bold text-brand disabled:border-line disabled:text-sub">
        {room < 1 ? '마지막 구간에 1개월은 남아야 해요' : '+ 구간 추가'}
      </button>

      <section aria-label="마지막 구간" className="rounded-xl border border-line p-4">
        <h3 className="font-bold">{segments.length ? '나머지 구간' : '전체 구간'} <span className="num font-normal text-sub">{range(lastRow)} · {lastRow.months}개월 (자동)</span></h3>
        <div className="mt-3 space-y-4">
          <Choice label="금액 정하는 방법" value={last.mode} onChange={(mode) => setLast({ mode })}
            options={[{ id: 'direct', label: '직접 지정' }, { id: 'target', label: '목표 원금에 맞추기' }]} />
          {last.mode === 'direct'
            ? <SliderField id="last-amount" label="월 납입액" unit="만 원" value={last.amount / 10000} min={0} max={cap / 10000} step={0.1} sliderStep={1} onChange={(v) => setLast({ amount: Math.round(v * 10000) })}
                hint={last.amount === 0 ? '이 기간에는 납입을 멈추고, 만기까지 해지하지 않고 두는 것으로 계산해요.' : undefined} />
            : <div>
                <div className="flex items-center justify-between gap-3">
                  <label htmlFor="target" className="font-semibold">만기까지 모을 원금</label>
                  <span className="flex items-center gap-1.5">
                    <NumberInput id="target" value={last.target / 10000} min={1} max={maxTotal} step={1} onChange={(v) => setLast({ target: v * 10000 })} className="h-11 w-24 rounded-xl border border-line px-2 text-right text-lg font-bold" />
                    <span className="text-sub">만 원</span>
                  </span>
                </div>
                <button type="button" onClick={() => setLast({ target: maxTotal * 10000 })} className="min-h-11 text-brand underline underline-offset-4">최대 원금 {maxTotal.toLocaleString()}만 원으로 맞추기</button>
                <div aria-live="polite">
                  {target.exceeds
                    ? <p className="rounded-xl bg-[#fff3e6] p-4 leading-relaxed"><strong>월 50만 원 한도 때문에 목표 달성이 어렵습니다.</strong> (가능 최대 원금: {man(target.maxPrincipal)} / 부족분: {man(target.shortage)})<br />나머지 기간은 월 50만 원으로 계산했어요.</p>
                    : <p className="rounded-xl bg-tint p-4 leading-relaxed">{target.alreadyMet ? '앞 구간만으로 목표를 채웠어요. 나머지 기간은 0원으로 계산해요.' : <>나머지 {lastRow.months}개월 동안 <strong className="num">매월 {man(lastRow.amount)}</strong>씩 넣으면 돼요. 천 원 단위로 올려 계산했어요.</>}</p>}
                </div>
              </div>}
        </div>
      </section>

      <p className="rounded-xl bg-bg p-4 leading-relaxed">
        {unused > 0 && <><strong className="num">이 계획에서 쓰지 못하는 한도는 모두 {man(unused)}이에요.</strong><br /></>}
        그달에 덜 넣은 한도는 다음 달로 이월되지 않아요. 나중에 월 50만 원보다 더 넣어 채울 수 없어요.
      </p>
    </div>
  )
}

/** 36개월 막대: 가로는 기간, 높이는 월 납입액 */
function PlanBar({ rows, cap, term }) {
  return (
    <figure>
      <figcaption className="text-sm text-sub">가로는 기간, 높이는 월 납입액이에요. 꼭대기가 월 50만 원 한도예요.</figcaption>
      <div className="mt-2 flex h-24 gap-0.5" role="img" aria-label={rows.map((r) => `${range(r)} 월 ${man(r.amount)}`).join(', ')}>
        {rows.map((r) => (
          <div key={r.start} title={`${range(r)} · 월 ${man(r.amount)}`} className="flex items-end bg-line/60" style={{ width: `${(r.months / term) * 100}%` }}>
            <div className="w-full rounded-t-sm bg-principal" style={{ height: `${(r.amount / cap) * 100}%` }} />
          </div>
        ))}
      </div>
      <div aria-hidden="true" className="num flex justify-between pt-1 text-sm text-sub"><span>1개월</span><span>{term}개월</span></div>
      <ul className="num mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {rows.map((r, i) => <li key={r.start}><span className="text-sub">{i + 1}. {range(r)}</span> <strong>{r.amount ? `월 ${man(r.amount)}` : '납입 중지'}</strong></li>)}
      </ul>
    </figure>
  )
}

/** 내 계획과 '매월 50만 원 균등 납입' 비교 */
export function PlanCompare({ mine, even }) {
  const rows = [['총 수령액', 'total'], ['내가 넣은 원금', 'principal'], ['정부기여금', 'contribution'], ['비과세 이자', 'interest']]
  const diff = Math.round(even.total) - Math.round(mine.total)
  return (
    <section className="card">
      <h2 className="h2">매월 50만 원씩 넣을 때와 비교</h2>
      <p className="mt-1 text-sub">{diff > 0
        ? <>매월 50만 원을 꽉 채우면 <strong className="num text-ink">{won(diff)}</strong>을 더 받아요. 이 중 원금이 {won(even.principal - mine.principal)}이에요.</>
        : '한도를 모두 채운 계획이에요. 균등 납입과 결과가 같아요.'}</p>
      <table className="num mt-4 w-full text-right">
        <thead><tr className="border-b border-line text-sm text-sub"><th className="py-2 text-left">만 원</th><th>내 계획</th><th>월 50만</th><th>차이</th></tr></thead>
        <tbody>{rows.map(([label, key]) => {
          const n = (v) => (v / 10000).toLocaleString('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
          const d = mine[key] - even[key]
          return <tr key={key} className={`border-b border-line ${key === 'total' ? 'font-bold' : ''}`}><th className="py-3 text-left font-[inherit]">{label}</th><td>{n(mine[key])}</td><td>{n(even[key])}</td><td>{Math.abs(d) < 0.5 ? '0.0' : `-${n(-d)}`}</td></tr>
        })}</tbody>
      </table>
    </section>
  )
}
