import { useState } from 'react'
import data from '../data/banksMilitary.json'
import { bestMilitaryPair, militaryCombo, militaryPayout, militaryRate } from '../lib/bankRates.js'
import { manwon, pct } from '../lib/format.js'
import Disclaimer from './Disclaimer.jsx'
import { CheckGrid, Choice, Select, SliderField, toggled } from './controls.jsx'
import { Source } from './YouthBanks.jsx'

const { banks, terms, product: P } = data
const pp = (v) => `${v.toFixed(1)}%p`
const label = (id) => data.categories.find((x) => x.id === id).label

export default function Military() {
  const [months, setMonths] = useState(18)
  const [categories, setCategories] = useState(new Set(data.defaultCategories))
  const [special, setSpecial] = useState(false)
  const [ids, setIds] = useState(['shinhan', 'kb'])
  const [amounts, setAmounts] = useState([30, 25])
  const [sort, setSort] = useState('mine')

  const options = { months, categories, special }
  const picks = ids.map((id, i) => ({ bank: banks.find((b) => b.id === id), amount: amounts[i] })).filter((x) => x.bank)
  const accounts = militaryCombo(picks, terms, options)
  const pay = militaryPayout(accounts, months, P.matchRate)
  // 한 은행 금액을 올리면 개인 한도(55만 원)를 넘지 않게 다른 은행 금액을 낮춤
  const changeAmount = (i, v) => setAmounts((a) => a.map((x, j) => (j === i ? v : Math.min(x, P.personMax - v))))
  const both = picks.length === 2

  const rows = banks.map((bank) => ({ bank, mine: militaryRate(bank, terms, options), max: militaryRate(bank, terms, { months }) }))
    .sort((a, b) => b[sort].rate - a[sort].rate || b.max.rate - a.max.rate)
  const term = terms.findLastIndex((t) => months >= t.from)

  return (
    <div className="space-y-5">
      <section className="card">
        <h2 className="h2">장병내일준비적금, 이것만 알면 돼요</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed">
          <li>전역(소집해제) 후 만기 해지하면 정부가 <strong>원금만큼 더</strong> 줘요. 은행 이자와 별도예요.</li>
          <li>한 달에 <strong>모두 55만 원, 은행 한 곳에는 30만 원</strong>까지 넣을 수 있어요. 한도를 채우려면 서로 다른 은행 두 곳에 가입해야 해요.</li>
          <li>금액은 5만 원 단위로 정하고, 나중에 한도를 바꿀 수 없어요.</li>
          <li>가입 대상: {P.eligibility}</li>
          <li>{P.early}</li>
        </ul>
        <p className="mt-4 rounded-xl bg-[#fff3e6] p-4 leading-relaxed"><strong>2027년 가입 전 확인:</strong> {P.tax}</p>
        <p className="mt-4 text-sm text-sub"><a className="link" href={P.sourceUrl} target="_blank" rel="noreferrer">국방부 안내</a>, <a className="link" href={P.taxSourceUrl} target="_blank" rel="noreferrer">조세특례제한법 제91조의19</a> {P.lastUpdated} 확인</p>
      </section>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="card space-y-6">
          <h2 className="h2">은행 두 곳 조합해 보기</h2>
          <Choice label="복무 형태" value={data.services.find((s) => s.months === months)?.id} onChange={(id) => setMonths(data.services.find((s) => s.id === id).months)}
            options={data.services.map((s) => ({ id: s.id, label: s.label, sub: `${s.months}개월` }))} />
          <SliderField id="army-months" label="가입 기간" unit="개월" value={months} min={P.minMonths} max={P.maxMonths} step={1} onChange={setMonths} hint="입대 후 늦게 가입한다면 남은 복무기간으로 바꿔 주세요." />
          <CheckGrid label="채울 수 있는 우대조건" options={data.categories} selected={categories} onToggle={(id) => setCategories(toggled(categories, id))} cols="grid-cols-1 min-[400px]:grid-cols-2" />
          <CheckGrid label="해당하는 분만" options={[{ id: 'special', label: '기초생활수급자예요', hint: '증빙서류가 필요한 특별 우대라 따로 계산해요' }]} selected={new Set(special ? ['special'] : [])} onToggle={() => setSpecial(!special)} cols="grid-cols-1" />
          <button type="button" onClick={() => { setIds(bestMilitaryPair(banks, terms, [30, 25], options)); setAmounts([30, 25]) }} className="min-h-12 w-full rounded-xl border border-brand font-bold text-brand">내 조건에서 금리가 가장 높은 두 곳 고르기</button>
          {ids.map((id, i) => (
            <div key={i} className="space-y-3 rounded-xl border border-line p-4">
              <Select label={`${i + 1}번째 은행`} value={id} onChange={(v) => setIds((a) => a.map((x, j) => (j === i ? v : x)))}
                options={[...(i ? [{ id: '', label: '가입 안 함' }] : []), ...banks.map((b) => ({ id: b.id, label: b.name, disabled: b.id === ids[1 - i] }))]} />
              {id && <SliderField id={`army-amount-${i}`} label="월 납입액" unit="만 원" value={amounts[i]} min={P.step} max={P.bankMax} step={P.step} onChange={(v) => changeAmount(i, v)} />}
            </div>
          ))}
        </section>

        <section className="rounded-2xl bg-navy p-5 text-white sm:p-7 lg:sticky lg:top-18" aria-live="polite">
          <h2 className="text-white/80">전역할 때 예상 금액</h2>
          <p className="num mt-1 text-4xl font-extrabold tracking-tight sm:text-5xl">{manwon(pay.total * 10000)}</p>
          <p className="num mt-2 text-white/80">매월 {pay.monthly}만 원 × {months}개월 · 평균 금리 연 {pay.averageRate.toFixed(2)}%</p>
          <dl className="num mt-6 space-y-3 border-t border-white/20 pt-5">
            {[['내가 넣은 원금', pay.principal], ['은행 이자 (비과세 기준)', pay.interest], ['정부 매칭지원금', pay.matching]].map(([k, v]) => (
              <div key={k} className="flex items-baseline justify-between gap-4"><dt className="text-white/80">{k}</dt><dd className="font-semibold">{manwon(v * 10000)}</dd></div>
            ))}
          </dl>
          <div className="mt-5 space-y-3">
            {accounts.map((a) => (
              <div key={a.bank.id} className="num rounded-xl bg-white/10 p-4">
                <p className="flex justify-between gap-3 font-bold"><span>{a.bank.name} · 월 {a.amount}만</span><span>연 {pct(a.rate)}</span></p>
                <p className="mt-1 text-sm text-white/80">기본 {pct(a.base)} + 일반 우대 {pp(a.general)}{a.special > 0 && ` + 특별 우대 ${pp(a.special)}`}</p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-sm leading-relaxed text-white/80">
            {both && '급여이체와 주택청약 우대는 한 은행에서만 받는 것으로 보고, 더 유리한 쪽에 넣었어요. '}
            {both ? `월 한도 ${P.personMax}만 원 중 ${pay.monthly}만 원을 써요.` : `은행 한 곳만 쓰면 월 ${P.bankMax}만 원까지예요. 두 곳이면 ${P.personMax}만 원까지 넣을 수 있어요.`}
            {' '}지원금은 만기 해지 뒤 정부가 따로 지급해요.
          </p>
          <div className="mt-4 text-sm leading-relaxed text-white/80"><Disclaimer /></div>
        </section>
      </div>

      <section>
        <h2 className="h2">은행별 비교 <span className="num font-normal text-sub">({months}개월 가입 기준)</span></h2>
        <p className="mt-1 text-sub">특별 우대는 기초생활수급자만 받을 수 있어서 일반 최고 금리에 넣지 않았어요.</p>
        <div className="mt-4"><Choice label="보는 순서" value={sort} onChange={setSort} options={[{ id: 'mine', label: '내 예상 금리순' }, { id: 'max', label: '일반 최고 금리순' }]} /></div>
        <ul className="mt-4 space-y-3">{rows.map((r) => <Bank key={r.bank.id} {...r} term={term} />)}</ul>
      </section>

      <section className="card text-sm leading-relaxed text-sub">
        <p><strong className="text-ink">비대면 가입:</strong> {P.onlineActive} {P.onlineSocial} <a className="link" href={P.onlineSourceUrl} target="_blank" rel="noreferrer">병무청 안내</a></p>
        <p className="mt-2">국방부 안내에는 기초생활수급자 추가 우대(3.0%p)가 기업은행과 국민은행 두 곳으로 적혀 있지만, 은행연합회 공시에는 더 많은 은행이 올라와 있어요. 가입할 은행에 꼭 확인하세요.</p>
        <p className="mt-2"><a className="link" href={data.sourceUrl} target="_blank" rel="noreferrer">{data.sourceName}</a> {data.lastUpdated} 확인</p>
      </section>
    </div>
  )
}

function Bank({ bank, mine, max, term }) {
  return (
    <li>
      <details className="card group">
        <summary className="grid list-none grid-cols-[1fr_auto_1rem] items-center gap-x-3 [&::-webkit-details-marker]:hidden md:grid-cols-[13rem_1fr_auto_1rem]">
          <span className="text-lg font-bold">{bank.name}</span>
          <span className="num col-span-3 row-start-2 mt-2 text-sm text-sub md:col-span-1 md:col-start-2 md:row-start-1 md:mt-0">
            기본 {pct(max.base)} · 일반 우대 {max.general ? `최대 ${pp(max.general)}` : '없음'} · 일반 최고 {pct(max.rate)}
            {bank.special && <span className="mt-1 block"><span className="inline-block rounded-md bg-[#fff3e6] px-2 py-0.5 text-ink">기초생활수급자 별도 +{pp(bank.special.rate)}</span></span>}
          </span>
          <span className="num text-right md:col-start-3"><span className="block text-sm text-sub">내 예상</span><span className="text-xl font-extrabold text-brand">{pct(mine.rate)}</span></span>
          <span aria-hidden="true" className="text-2xl text-sub transition-transform group-open:rotate-45 md:col-start-4">+</span>
        </summary>
        <h3 className="mt-4 font-semibold">가입 기간별 기본금리</h3>
        <dl className="num mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
          {terms.map((t, i) => <div key={t.from} className={`rounded-xl px-3 py-2 ${i === term ? 'bg-tint font-bold text-brand' : 'bg-bg'}`}><dt className="text-sm">{t.label}</dt><dd>{pct(bank.baseRates[i])}</dd></div>)}
        </dl>
        <h3 className="mt-5 font-semibold">일반 장병 우대금리</h3>
        {bank.conditions.length
          ? <ul>{bank.conditions.map((x) => (
              <li key={x.id} className="flex items-start justify-between gap-3 border-b border-line py-3">
                <span><strong>{x.name}</strong> <span className="text-sm text-sub">{label(x.category)}</span><span className="mt-0.5 block text-sub">{x.desc}{x.minMonths && ` (${x.minMonths}개월 이상 가입할 때)`}</span></span>
                <span className="num shrink-0 font-bold">+{pp(x.rate)}</span>
              </li>))}</ul>
          : <p className="mt-2 text-sub">공시된 우대조건이 없어요.</p>}
        {bank.special && <>
          <h3 className="mt-5 font-semibold">취약계층 특별 우대금리</h3>
          <p className="mt-2 flex items-start justify-between gap-3 rounded-xl bg-[#fff3e6] p-4"><span><strong>{bank.special.name}</strong><span className="mt-0.5 block text-sub">{bank.special.desc}{bank.special.minMonths && ` (${bank.special.minMonths}개월 이상 가입할 때)`}</span></span><span className="num shrink-0 font-bold">+{pp(bank.special.rate)}</span></p>
        </>}
        {bank.perks.length > 0 && <><h3 className="mt-5 font-semibold">부가 혜택</h3><ul className="mt-2 list-disc space-y-1 pl-5">{bank.perks.map((x) => <li key={x}>{x}</li>)}</ul></>}
        <h3 className="mt-5 font-semibold">비대면 가입</h3>
        <p className="mt-1">현역·상근: 나라사랑포털 앱에서 확인 · 사회복무요원: {bank.onlineSocial}</p>
        {bank.note && <p className="mt-3 text-sub">{bank.note}</p>}
        <Source item={bank} />
      </details>
    </li>
  )
}
