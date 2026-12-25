import data from '../data/banksMilitary.json'
import { bestMilitaryPair, militaryCombo, militaryPayout, today } from '../lib/bankRates.js'
import { manwon, pct2, pp } from '../lib/format.js'
import Disclaimer from './Disclaimer.jsx'
import { Choice, NumberInput, Select, SliderField } from './controls.jsx'

const { banks, terms, product: P } = data

/** 제도 안내와 세금 주의 */
export function ArmyIntro() {
  return (
    <section className="card">
      <h2 className="h2">군적금, 이것만 알면 돼요</h2>
      <ul className="mt-3 list-disc space-y-1.5 pl-5 leading-relaxed">
        <li>전역(소집해제) 후 만기 해지하면 정부가 <strong>원금만큼 더</strong> 줘요. 은행 이자와 별도예요.</li>
        <li>한 달에 <strong>모두 {P.personMax}만 원, 은행 한 곳에는 {P.bankMax}만 원</strong>까지 넣을 수 있어요. 한도를 채우려면 서로 다른 은행 두 곳에 가입해야 해요.</li>
        <li>금액은 {P.step}만 원 단위로 정하고, 나중에 바꿀 수 없어요. {P.early}</li>
        <li>가입 대상: {P.eligibility}</li>
      </ul>
      <p className="mt-4 rounded-xl bg-[#fff3e6] p-4 leading-relaxed"><strong>2027년에 가입한다면:</strong> {P.tax}</p>
      <p className="mt-3 text-sm text-sub"><a className="link" href={P.sourceUrl} target="_blank" rel="noreferrer">국방부 안내</a>, <a className="link" href={P.taxSourceUrl} target="_blank" rel="noreferrer">조세특례제한법 제91조의19</a> {P.lastUpdated} 확인</p>
    </section>
  )
}

export function ServicePicker({ months, onChange }) {
  return (
    <div className="space-y-5">
      <Choice label="복무 형태" value={data.services.find((s) => s.months === months)?.id} onChange={(id) => onChange(data.services.find((s) => s.id === id).months)} cols="grid-cols-2 lg:grid-cols-4"
        options={data.services.map((s) => ({ id: s.id, label: s.label, sub: `${s.months}개월` }))} />
      <SliderField id="army-months" label="가입 기간" unit="개월" value={months} min={P.minMonths} max={P.maxMonths} step={1} onChange={onChange} hint="입대 후 늦게 가입한다면 남은 복무기간으로 바꿔 주세요." />
    </div>
  )
}

export default function ArmyCalc({ months, setMonths, pick, combo, setCombo, onOpenBanks }) {
  const ctx = { terms, months, joined: pick.joined, date: today() }
  const set = (patch) => setCombo((c) => ({ ...c, ...patch }))
  const { ids, amounts, manual, shared } = combo
  const swap = (list, i, v) => list.map((x, j) => (j === i ? v : x))

  const picks = ids.map((id, i) => ({ bank: banks.find((b) => b.id === id), amount: amounts[i] })).filter((x) => x.bank)
  const accounts = militaryCombo(picks, shared, pick, ctx).map((a, i) => ({ ...a, auto: a.rate, rate: manual[i] ?? a.rate }))
  const pay = militaryPayout(accounts, months, P.matchRate)
  const both = picks.length === 2
  // 한 은행 금액을 올리면 개인 한도(55만 원)를 넘지 않게 다른 은행 금액을 낮춤
  const changeAmount = (i, v) => set({ amounts: amounts.map((x, j) => (j === i ? v : Math.min(x, P.personMax - v))) })

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        <section className="card space-y-6">
          <h2 className="h2">복무기간과 은행 두 곳을 골라 주세요</h2>
          <ServicePicker months={months} onChange={setMonths} />
          <div>
            <button type="button" onClick={() => { const best = bestMilitaryPair(banks, [30, 25], pick, ctx); set({ ids: best.ids, shared: best.shared, amounts: [30, 25], manual: [null, null] }) }}
              className="min-h-12 w-full rounded-xl border border-brand px-3 font-bold text-brand">내 조건에서 금리가 가장 높은 두 곳 고르기</button>
            <button type="button" onClick={onOpenBanks} className="min-h-11 text-left font-semibold text-brand underline underline-offset-4">내 우대조건 바꾸러 가기</button>
          </div>
          {ids.map((id, i) => {
            const a = accounts.find((x) => x.bank.id === id)
            return (
              <div key={i} className="space-y-4 rounded-xl border border-line p-4">
                <Select label={`${i + 1}번째 은행`} value={id} onChange={(v) => set({ ids: swap(ids, i, v), manual: swap(manual, i, null) })}
                  options={[...(i ? [{ id: '', label: '가입 안 함' }] : []), ...banks.map((b) => ({ id: b.id, label: b.name, disabled: b.id === ids[1 - i] }))]} />
                {a && <>
                  <SliderField id={`army-amount-${i}`} label="월 납입액" unit="만 원" value={amounts[i]} min={P.step} max={P.bankMax} step={P.step} onChange={(v) => changeAmount(i, v)} />
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <label htmlFor={`army-rate-${i}`} className="font-semibold">적용 금리</label>
                      <span className="flex items-center gap-1.5">
                        <NumberInput id={`army-rate-${i}`} value={a.rate} min={1} max={15} step={0.1} onChange={(v) => set({ manual: swap(manual, i, v === a.auto ? null : v) })} className="h-11 w-20 rounded-xl border border-line px-2 text-right text-lg font-bold" />
                        <span className="w-8 text-sub">%</span>
                      </span>
                    </div>
                    <p className="num text-sm text-sub">{manual[i] == null
                      ? <>기본 {pct2(a.base)} + 내 조건 우대 {pp(a.bonus)}가 자동으로 들어갔어요.</>
                      : <button type="button" onClick={() => set({ manual: swap(manual, i, null) })} className="min-h-11 text-brand underline underline-offset-4">내 조건으로 계산한 {pct2(a.auto)}로 되돌리기</button>}</p>
                  </div>
                </>}
              </div>
            )
          })}
          {both && (
            <div className="space-y-4">
              <p className="text-sm text-sub">급여 통장과 주택청약통장은 보통 한 은행에만 둘 수 있어요. 어느 은행에서 우대를 받을지 골라 주세요.</p>
              {[['salary', '급여이체 우대를 받을 은행'], ['housing', '주택청약 우대를 받을 은행']].map(([k, label]) => (
                <Choice key={k} label={label} value={shared[k]} onChange={(v) => set({ shared: { ...shared, [k]: v } })} options={picks.map((p, i) => ({ id: i, label: p.bank.name }))} />
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl bg-navy p-5 text-white sm:p-7 lg:sticky lg:top-32" aria-live="polite">
          <h2 className="text-white/80">전역할 때 예상 수령액</h2>
          <p className="num mt-1 text-4xl font-extrabold tracking-tight sm:text-5xl">{manwon(pay.total * 10000)}</p>
          <p className="num mt-2 text-white/80">매월 {pay.monthly}만 원 × {months}개월 · 평균 금리 연 {pct2(pay.averageRate)}</p>
          <dl className="num mt-6 space-y-3 border-t border-white/20 pt-5">
            {[['내가 넣은 원금', pay.principal], ['은행 이자 (비과세 기준)', pay.interest], ['정부 매칭지원금', pay.matching]].map(([k, v]) => (
              <div key={k} className="flex items-baseline justify-between gap-4"><dt className="text-white/80">{k}</dt><dd className="font-semibold">{manwon(v * 10000)}</dd></div>
            ))}
          </dl>
          <div className="mt-5 space-y-3">
            {accounts.map((a) => <p key={a.bank.id} className="num flex justify-between gap-3 rounded-xl bg-white/10 p-4 font-bold"><span>{a.bank.name} · 월 {a.amount}만</span><span>연 {pct2(a.rate)}</span></p>)}
          </div>
          <p className="mt-4 text-sm leading-relaxed text-white/80">
            {both ? `월 한도 ${P.personMax}만 원 중 ${pay.monthly}만 원을 써요.` : `은행 한 곳만 쓰면 월 ${P.bankMax}만 원까지예요. 두 곳이면 ${P.personMax}만 원까지 넣을 수 있어요.`} 매칭지원금은 만기 해지 뒤 정부가 따로 지급해요.
          </p>
          <div className="mt-4 text-sm leading-relaxed text-white/80"><Disclaimer /></div>
        </section>
      </div>
      <ArmyIntro />
    </div>
  )
}
