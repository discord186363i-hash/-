import { useState } from 'react'
import policies from '../data/policies.json'
import { simulate, timeline } from '../lib/calc.js'
import { manwon, pct, won } from '../lib/format.js'
import { Disclaimer } from '../App.jsx'
import { Choice, SliderField } from './controls.jsx'
import ConditionCheck from './ConditionCheck.jsx'
import { Breakdown, Timeline } from './Results.jsx'
import LeapSwitch from './LeapSwitch.jsx'

const P = policies.product
const fixed = { term: P.termMonths, baseRate: P.baseRate, taxRate: P.generalTaxRate }

export default function Simulator() {
  const [basis, setBasis] = useState(policies.defaultBasis)
  const [typeId, setTypeId] = useState(policies.bases[policies.defaultBasis].defaultType)
  const [monthly, setMonthly] = useState(P.monthlyDefault / 10000)
  const [rate, setRate] = useState(P.rateDefault)
  const [months, setMonths] = useState(P.termMonths)

  const { types } = policies.bases[basis]
  const type = types.find((t) => t.id === typeId)
  const changeBasis = (b) => {
    setBasis(b)
    if (!policies.bases[b].types.some((t) => t.id === typeId))
      setTypeId(typeId === 'local' ? 'preferred' : policies.bases[b].defaultType)
  }
  const input = { monthly: monthly * 10000, months, rate, matchRate: type.matchRate, ...fixed }
  const result = simulate(input)

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="card space-y-6">
          <h2 className="h2">조건을 골라 주세요</h2>
          <Choice label="적용 기준" value={basis} onChange={changeBasis}
            options={Object.entries(policies.bases).map(([id, b]) => ({ id, label: b.label }))} />
          <Choice label="가입 유형" value={typeId} onChange={setTypeId} cols="grid-cols-3"
            options={types.map((t) => ({ id: t.id, label: t.name, sub: t.matchRate ? `기여금 ${t.matchRate}%` : '비과세만' }))} />
          <p className="-mt-3 text-sm text-sub">{type.desc}. {policies.bases[basis].status}</p>
          <SliderField id="monthly" label="월 납입액" unit="만 원" value={monthly} min={P.monthlyMin / 10000} max={P.monthlyMax / 10000} step={1} onChange={setMonthly} />
          <SliderField id="rate" label="적용 금리" unit="%" value={rate} min={P.rateMin} max={P.rateMax} step={0.1} onChange={setRate}
            hint={<>{P.rateNote} <a className="link" href={P.rateCompareUrl} target="_blank" rel="noreferrer">기관별 금리 보기</a></>} />
          <SliderField id="months" label="납입 기간" unit="개월" value={months} min={1} max={P.termMonths} step={1} onChange={setMonths}
            hint={months < P.termMonths ? `${months}개월 동안만 넣고, 해지하지 않은 채 36개월 만기까지 두는 것으로 계산해요.` : '매달 같은 금액을 36개월 동안 넣는 것으로 계산해요.'} />
        </section>

        <div className="space-y-5">
        <section className="rounded-2xl bg-navy p-5 text-white sm:p-7" aria-live="polite">
          <h2 className="text-white/80">3년 만기 예상 수령액</h2>
          <p className="num mt-1 text-4xl font-extrabold tracking-tight sm:text-5xl">{manwon(result.total)}</p>
          <p className="num mt-2 text-white/80">정확히는 {won(result.total)}</p>
          <dl className="num mt-6 space-y-3 border-t border-white/20 pt-5">
            <Row label="내가 넣은 원금" value={won(result.principal)} />
            <Row label="더 받는 돈" value={`+${won(result.contribution + result.interest)}`} strong />
            <Row label="매달 정부기여금" value={won(result.matchMonthly)} />
          </dl>
          <div className="mt-5 rounded-xl bg-white/10 p-4">
            <p>세금 떼는 일반 적금이라면</p>
            <p className="num mt-1 text-2xl font-bold">연 {pct(result.equivalentRate)} 적금과 같은 효과</p>
            <p className="mt-1 text-sm text-white/80">이자에 세금 15.4%를 떼는 단리 적금에 같은 금액을 넣었을 때 기준이에요.</p>
          </div>
          <div className="mt-5 text-sm leading-relaxed text-white/80"><Disclaimer /></div>
        </section>
        <Breakdown result={result} />
        </div>
      </div>

      <ConditionCheck basis={basis} onApply={setTypeId} />

      <Timeline rows={timeline(input)} />

      <Comparison input={input} />

      <section className="card">
        <h2 className="h2">모집 일정</h2>
        <dl className="mt-3">
          {policies.schedule.map((s) => (
            <div key={s.label} className="grid gap-x-4 border-b border-line py-3 last:border-0 sm:grid-cols-[9rem_1fr_auto]">
              <dt className="font-semibold">{s.label} <span className="font-normal text-sub">({s.state})</span></dt>
              <dd>{s.value}</dd>
              <dd className="text-sm"><a className="link" href={s.sourceUrl} target="_blank" rel="noreferrer">공식 자료</a> <span className="text-sub">{s.lastUpdated} 확인</span></dd>
            </div>
          ))}
        </dl>
      </section>

      <LeapSwitch />
      <Method />
    </div>
  )
}

const Row = ({ label, value, strong }) => (
  <div className="flex items-baseline justify-between gap-4"><dt className="text-white/80">{label}</dt><dd className={strong ? 'text-xl font-bold' : 'font-semibold'}>{value}</dd></div>
)

function Comparison({ input }) {
  const old = policies.bases['2026'].types
  const rows = policies.bases['2027'].types.map((t) => {
    const before = old.find((o) => o.id === t.from2026)
    return { ...t, before, a: simulate({ ...input, matchRate: before.matchRate }).total, b: simulate({ ...input, matchRate: t.matchRate }).total }
  })
  const max = Math.max(...rows.map((r) => r.b))
  return (
    <section className="card">
      <h2 className="h2">2026년 기준과 2027년 개편, 얼마나 달라지나요?</h2>
      <p className="mt-1 text-sub">위에서 고른 금액·금리·기간으로 비교했어요. 2026년 가입자는 소급 적용이 모두 반영됐을 때 금액이에요.</p>
      <div className="num mt-5 grid gap-6 md:grid-cols-3 md:gap-8">
        {rows.map((r) => (
          <div key={r.id}>
            <h3 className="font-bold">{r.name}</h3>
            <Bar label={`2026년 ${r.before.name} ${r.before.matchRate}%`} value={r.a} max={max} color="#8d9bb3" />
            <Bar label={`2027년 ${r.matchRate}%`} value={r.b} max={max} color="var(--color-principal)" />
            <p className="mt-3 font-bold">{r.b - r.a >= 1 ? `+${won(r.b - r.a)}` : '받는 금액은 같아요'}</p>
            <p className="text-sm text-sub">{r.id === 'general' ? '대신 소득요건이 없어져 가입 문턱이 낮아졌어요.' : r.id === 'local' ? '2026년 우대형이던 지방 재직자 기준이에요. 세부 요건은 공고 예정이에요.' : '기여금 비율이 3%p 올랐어요.'}</p>
          </div>
        ))}
      </div>
      <p className="mt-5 text-sm text-sub">2026년에 ‘세제혜택 전용’으로 가입한 분이 2027년에 일반형 기여금을 받게 되는지는 아직 구체적으로 안내되지 않았어요.</p>
    </section>
  )
}

const Bar = ({ label, value, max, color }) => (
  <div className="mt-3">
    <div className="flex justify-between gap-2"><span className="text-sm text-sub">{label}</span><span className="font-semibold">{manwon(value)}</span></div>
    <div className="mt-1 h-4 rounded-r-sm" style={{ width: `${(value / max) * 100}%`, background: color }} />
  </div>
)

function Method() {
  const ex = policies.officialExamples
  return (
    <details className="card">
      <summary className="h2 min-h-11 content-center">어떻게 계산했나요?</summary>
      <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed">
        <li>매달 초 같은 금액을 넣고, 이자는 단리로 계산해요. 첫 달에 넣은 돈은 36개월치, 마지막 달에 넣은 돈은 1개월치 이자가 붙어요.</li>
        <li>내가 넣은 돈에는 선택한 금리를, 정부기여금에는 기본금리 {P.baseRate}%를 적용해요. 기여금 금리는 공식 발표 금액에 맞춰 역산한 가정이라 실제와 다를 수 있어요.</li>
        <li>기여금은 납입한 달에 바로 들어온다고 가정해요. 실제로 한 달쯤 늦게 들어와도 차이는 대체로 1만~2만 원 이내예요. 소급분은 늦게 들어오는 만큼 이자가 조금 더 줄 수 있어요.</li>
        <li>환산 수익률은 (기여금 + 이자) ÷ (평균적으로 맡긴 돈 × 기간 × 84.6%)로 구해요.</li>
      </ul>
      <h3 className="mt-5 font-bold">금융위원회 발표 금액과 비교 (월 50만 원, 36개월)</h3>
      <div className="overflow-x-auto">
        <table className="num mt-2 w-full min-w-sm text-right">
          <thead><tr className="border-b border-line text-sm text-sub"><th className="py-2 text-left">2026년 기준</th><th>공식 발표</th><th>이 계산기</th><th>환산 수익률</th></tr></thead>
          <tbody>{ex.cases.map((c) => {
            const r = simulate({ monthly: ex.monthly, months: ex.months, rate: c.rate, matchRate: c.matchRate, ...fixed })
            return <tr key={c.name + c.rate} className="border-b border-line"><th className="py-2 text-left font-normal">{c.name} · 금리 {c.rate}%</th><td>{c.totalManwon.toLocaleString()}만</td><td>{(r.total / 10000).toLocaleString('ko-KR', { maximumFractionDigits: 1 })}만</td><td>{pct(r.equivalentRate)}</td></tr>
          })}</tbody>
        </table>
      </div>
      <p className="mt-3 text-sm"><a className="link" href={ex.sourceUrl} target="_blank" rel="noreferrer">금융위원회 보도자료</a> <span className="text-sub">{ex.lastUpdated} 확인</span></p>
    </details>
  )
}
