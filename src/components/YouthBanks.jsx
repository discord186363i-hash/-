import { useState } from 'react'
import data from '../data/banksYouthFuture.json'
import { bestYouthRate, isOpen, matchConditions, youthRate } from '../lib/bankRates.js'
import { pct } from '../lib/format.js'
import { CheckGrid, Choice, Select, toggled } from './controls.jsx'

const open = data.banks.filter((b) => b.status === '공시됨')
const soon = data.banks.filter((b) => b.status !== '공시됨')
const SORTS = [
  { id: 'mine', label: '내 예상 금리순' },
  { id: 'max', label: '최고 금리순' },
  { id: 'salary', label: '급여이체만 할 때' },
  { id: 'nocard', label: '카드 실적 없이' },
]
const pp = (v) => `${v.toFixed(1)}%p`

export default function YouthBanks({ onUseRate }) {
  const [mainBank, setMainBank] = useState('')
  const [joined, setJoined] = useState(false)
  const [abilities, setAbilities] = useState(new Set(data.defaultAbilities))
  const [overrides, setOverrides] = useState({}) // 은행 카드에서 직접 바꾼 체크: { 은행id: { 조건id: true/false } }
  const [sort, setSort] = useState('mine')
  const reset = (fn) => (v) => { fn(v); setOverrides({}) }

  const rows = open.map((bank) => {
    const checked = matchConditions(bank, abilities, { mainBank, joined, overrides: overrides[bank.id] })
    const max = bestYouthRate(bank, { joined })
    const salary = youthRate(bank, matchConditions(bank, new Set(['salary']), { mainBank, joined, ignoreRequires: true })).rate
    return { bank, checked, mine: youthRate(bank, checked), max, salary, nocard: bestYouthRate(bank, { joined, cardFree: true }) }
  })
  const key = { mine: (r) => r.mine.rate, max: (r) => r.max, salary: (r) => r.salary, nocard: (r) => r.nocard }[sort]
  const sorted = [...rows].sort((a, b) => key(b) - key(a) || b.mine.rate - a.mine.rate || b.max - a.max)
  const top = Math.max(...rows.map((r) => r.mine.rate))
  const best = rows.filter((r) => r.mine.rate === top)
  const mine = rows.find((r) => r.bank.id === mainBank)
  const hero = mine ?? best[0]

  const flip = (bank, cond, on) => setOverrides((o) => ({ ...o, [bank.id]: { ...o[bank.id], [cond.id]: on } }))

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section className="card space-y-5">
          <h2 className="h2">내가 할 수 있는 조건을 골라 주세요</h2>
          <Choice label="가입 시점" value={joined ? 'y' : 'n'} onChange={reset((v) => setJoined(v === 'y'))}
            options={[{ id: 'n', label: '새로 가입할 거예요' }, { id: 'y', label: '이미 가입했어요' }]} />
          <Select label="주거래 은행" value={mainBank} onChange={reset(setMainBank)}
            options={[{ id: '', label: '선택 안 함' }, ...open.map((b) => ({ id: b.id, label: b.name }))]} />
          <CheckGrid label="해당되는 것 모두" options={data.abilities} selected={abilities} onToggle={(id) => reset(setAbilities)(toggled(abilities, id))} cols="grid-cols-1 sm:grid-cols-2" />
        </section>

        <section className="rounded-2xl bg-navy p-5 text-white sm:p-7 lg:sticky lg:top-18" aria-live="polite">
          <h2 className="text-white/80">{mine ? `${hero.bank.name} 내 예상 금리` : '내 조건에서 가장 높은 예상 금리'}</h2>
          <p className="num mt-1 text-4xl font-extrabold sm:text-5xl">연 {pct(hero.mine.rate)}</p>
          <p className="num mt-2 text-white/80">{mine
            ? `기본 ${pct(hero.bank.baseRate)} + 우대 ${pp(hero.mine.bonus)}`
            : best.map((r) => r.bank.name).join(', ')}</p>
          {mine && top > hero.mine.rate && <p className="mt-3 rounded-xl bg-white/10 p-4">같은 조건이면 <strong>{best.map((r) => r.bank.name).join(', ')}</strong>에서 <strong className="num">연 {pct(top)}</strong>까지 가능해요.</p>}
          <button type="button" onClick={() => onUseRate(hero.mine.rate, hero.bank.name)} className="mt-5 min-h-12 w-full rounded-xl bg-white px-4 font-bold text-navy">이 금리로 시뮬레이터 계산하기</button>
          <p className="mt-4 text-sm leading-relaxed text-white/80">만기까지 조건을 모두 지켰을 때의 예상 금리예요. {mine && '주거래 은행이라 ‘첫 거래’ 우대는 빼고 계산했어요. 해당되면 아래 목록에서 직접 체크하세요.'}</p>
        </section>
      </div>

      <section>
        <h2 className="h2">은행별 비교</h2>
        <p className="mt-1 text-sub">은행을 누르면 자세한 우대조건이 열려요. 거기에서 조건을 하나씩 켜고 끌 수 있어요.</p>
        <div className="mt-4"><Choice label="보는 순서" value={sort} onChange={setSort} options={SORTS} cols="grid-cols-2 md:grid-cols-4" /></div>
        <ul className="mt-4 space-y-3">
          {sorted.map((r) => <BankCard key={r.bank.id} row={r} sort={sort} joined={joined} main={r.bank.id === mainBank} onFlip={flip} onUseRate={onUseRate} />)}
          {soon.map((b) => (
            <li key={b.id} className="card">
              <p className="flex flex-wrap items-center gap-2 text-lg font-bold">{b.name} <span className="rounded-md bg-line px-2 py-0.5 text-sm">{b.status}</span></p>
              <p className="mt-2">{b.cautions[0]} 금리와 우대조건은 <strong>공식 공시 확인 필요</strong>예요.</p>
              <Source item={b} name="금융위원회 자료" />
            </li>
          ))}
        </ul>
      </section>

      <section className="card text-sm leading-relaxed text-sub">
        <p>{data.difficultyNote}</p>
        <p className="mt-2">공통 우대(소득 0.5%p, 재무상담 0.2%p)는 모든 은행이 같고, 은행별 최대 우대 안에 포함돼요. 우대조건은 바뀔 수 있으니 가입 전에 은행 상품설명서를 확인하세요.</p>
        <p className="mt-2"><a className="link" href={data.sourceUrl} target="_blank" rel="noreferrer">{data.sourceName}</a> {data.lastUpdated} 확인</p>
      </section>
    </div>
  )
}

export const Source = ({ item, name = '은행연합회 공시' }) => (
  <p className="mt-4 text-sm text-sub"><a className="link" href={item.sourceUrl} target="_blank" rel="noreferrer">{name}</a> {item.lastUpdated} 확인{item.bankUpdated && ` · 은행 제공일 ${item.bankUpdated}`} · 문의 <a className="link" href={`tel:${item.phone}`}>{item.phone}</a></p>
)

function BankCard({ row, sort, joined, main, onFlip, onUseRate }) {
  const { bank, checked, mine, max } = row
  const own = youthRate(bank, new Set(bank.conditions.filter((x) => !x.common).map((x) => x.id))).bonus
  const total = bank.conditions.reduce((a, x) => a + Math.round(x.rate * 10), 0) / 10
  const group = (title, list) => (
    <fieldset className="mt-4">
      <legend className="font-semibold">{title}</legend>
      {list.map((x) => {
        const usable = isOpen(x, joined)
        return (
          <label key={x.id} className={`flex min-h-12 items-start gap-3 border-b border-line py-3 ${usable && !x.auto ? 'cursor-pointer' : ''}`}>
            <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-brand" checked={checked.has(x.id)} disabled={!usable || x.auto} onChange={(e) => onFlip(bank, x, e.target.checked)} />
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-baseline gap-x-2"><strong>{x.name}</strong><span className="text-sm text-sub">{usable ? x.difficulty : '새 가입자는 받을 수 없어요'}</span></span>
              <span className="mt-0.5 block text-sub">{x.desc}</span>
            </span>
            <span className="num shrink-0 font-bold">+{pp(x.rate)}</span>
          </label>
        )
      })}
    </fieldset>
  )
  return (
    <li>
      <details className="card group">
        <summary className="grid list-none grid-cols-[1fr_auto_1rem] items-center gap-x-3 [&::-webkit-details-marker]:hidden md:grid-cols-[13rem_1fr_auto_1rem]">
          <span className="text-lg font-bold">{bank.name}{main && <span className="ml-2 rounded-md bg-tint px-2 py-0.5 text-sm text-brand">주거래</span>}</span>
          <span className="num col-span-3 row-start-2 mt-2 text-sm text-sub md:col-span-1 md:col-start-2 md:row-start-1 md:mt-0">
            기본 {pct(bank.baseRate)} · 은행 우대 최대 {pp(own)} · 공통 우대 0.7%p<br />
            최고 {pct(max)}{max < bank.maxRate && ` (기간 한정 우대 포함 공시 최고 ${pct(bank.maxRate)})`}
            {sort === 'salary' && <strong className="block text-ink">급여이체만 하면 연 {pct(row.salary)}{bank.conditions.some((x) => x.requires) && ' (마케팅 동의는 필요)'}</strong>}
            {sort === 'nocard' && <strong className="block text-ink">카드 실적 없이 최고 연 {pct(row.nocard)}</strong>}
          </span>
          <span className="num text-right md:col-start-3"><span className="block text-sm text-sub">내 예상</span><span className="text-xl font-extrabold text-brand">{pct(mine.rate)}</span></span>
          <span aria-hidden="true" className="text-2xl text-sub transition-transform group-open:rotate-45 md:col-start-4">+</span>
        </summary>
        {group('은행별 우대', bank.conditions.filter((x) => !x.common))}
        {group('공통 우대 (모든 은행 같음)', bank.conditions.filter((x) => x.common))}
        {total > bank.maxBonus && <p className="mt-3 text-sm text-sub">조건을 모두 더하면 {pp(total)}지만, 실제로는 최대 {pp(bank.maxBonus)}까지만 인정돼요.</p>}
        {mine.capped && <p className="mt-3 rounded-xl bg-[#fff3e6] p-4">고른 조건은 모두 {pp(mine.raw)}지만 인정 한도 때문에 <strong>{pp(mine.bonus)}</strong>만 적용했어요.</p>}
        {bank.cautions.length > 0 && <ul className="mt-3 list-disc space-y-1 pl-5 text-sub">{bank.cautions.map((x) => <li key={x}>{x}</li>)}</ul>}
        <button type="button" onClick={() => onUseRate(mine.rate, bank.name)} className="num mt-4 min-h-12 w-full rounded-xl bg-brand px-4 font-bold text-white sm:w-auto">연 {pct(mine.rate)}로 시뮬레이터 계산하기</button>
        <Source item={bank} />
      </details>
    </li>
  )
}
