import { useState } from 'react'
import { armyPayout, BANK_MAX, groupItems, limitAmount, pairRates, PERSON_MAX, rankArmy } from '../lib/army.js'
import { fits, isOpen, today } from '../lib/bankRates.js'
import { manwon, pct2, pp, won } from '../lib/format.js'
import { PRODUCTS } from '../products.js'
import Disclaimer from './Disclaimer.jsx'
import { Tag } from './BankPanel.jsx'
import { Check, Choice, FoldCard, Select, SliderField, Tip } from './controls.jsx'

const data = PRODUCTS.army.data
const { banks, terms, product: P } = data
const bankOf = (id) => banks.find((b) => b.id === id)
const short = (name) => name.replace(/은행$/, '')

/** 화면 여러 곳에서 같은 결과를 쓰도록 순위와 조합을 한 번에 계산 */
export function solveArmy(army, combo) {
  const rank = rankArmy(banks, army, terms)
  const ids = combo.ids ?? rank.pair
  // 추천 그대로일 때는 추천 계산에서 정한 급여 은행을 그대로 씀
  const fixed = combo.ids ? army : { ...army, salaryBank: rank.salaryAt ?? '' }
  const accounts = pairRates(ids.map((id, i) => ({ bank: bankOf(id), amount: combo.amounts[i] })), fixed, terms)
  return { rank, ids, accounts, pay: armyPayout(accounts, army.months, P.matchRate) }
}

export function ArmyIntro() {
  return (
    <FoldCard title="군적금이 처음이라면" sub="지원금, 한도, 가입 대상과 비과세 기한을 확인하세요.">
      <ul className="mt-4 list-disc space-y-1.5 pl-5 leading-relaxed">
        <li>전역(소집해제) 후 만기 해지하면 정부가 <strong>원금만큼 더</strong> 줘요. 은행 이자와 별도예요.</li>
        <li>한 달에 <strong>모두 {P.personMax}만 원, 은행 한 곳에는 {P.bankMax}만 원</strong>까지 넣을 수 있어요. 한도를 채우려면 서로 다른 은행 두 곳에 가입해야 해요.</li>
        <li>금액은 {P.step}만 원 단위로 정하고, 나중에 바꿀 수 없어요. {P.early}</li>
        <li>가입 대상: {P.eligibility}</li>
        <li>{P.onlineActive} {P.onlineSocial} <a className="link" href={P.onlineSourceUrl} target="_blank" rel="noreferrer">병무청 안내</a></li>
      </ul>
      <p className="mt-3 text-sm text-sub"><a className="link" href={P.sourceUrl} target="_blank" rel="noreferrer">국방부 안내</a>, <a className="link" href={P.taxSourceUrl} target="_blank" rel="noreferrer">조세특례제한법 제91조의19</a> {P.lastUpdated} 확인</p>
    </FoldCard>
  )
}

/** 은행별로 켜고 끌 수 있는 조건 묶음 */
function Group({ title, sub, items, army, setOn, allLabel = '모두 가능', noneLabel = '모두 불가' }) {
  const usable = items.filter((i) => isOpen(i.x) && fits(i.x, { months: army.months }))
  const count = usable.filter((i) => army.on.includes(i.key)).length
  const button = (label, on, active) => (
    <button type="button" aria-pressed={active} onClick={() => setOn(items.map((i) => i.key), on)} className={`min-h-11 rounded-xl border px-2 ${active ? 'border-brand bg-tint font-bold text-brand' : 'border-line bg-white'}`}>{label}</button>
  )
  return (
    <fieldset className="rounded-xl border border-line p-4">
      <legend className="sr-only">{title}</legend>
      <p className="font-semibold" aria-hidden="true">{title}</p>
      {sub && <p className="mt-0.5 text-sm text-sub">{sub}</p>}
      <div className="mt-3 grid grid-cols-2 gap-2">{button(allLabel, true, usable.length > 0 && count === usable.length)}{button(noneLabel, false, count === 0)}</div>
      <details className="mt-2">
        <summary className="min-h-11 content-center font-semibold text-brand">은행별로 확인하고 바꾸기 ({count}/{items.length})</summary>
        <div className="space-y-2">
          {items.map(({ bank, x, key }) => {
            const ok = isOpen(x) && fits(x, { months: army.months })
            return <Check key={key} checked={ok && army.on.includes(key)} disabled={!ok} onChange={(v) => setOn([key], v)} label={`${bank.name} · ${x.name}`} end={`+${pp(x.rate)}`}
              hint={!isOpen(x) ? '기간이 끝난 이벤트예요.' : !ok ? `${x.minMonths}개월 이상 가입해야 받을 수 있어요.` : `${x.criteria}${x.period ? '' : ' 유지 기간: 공식 상품설명서 확인 필요'}`} />
          })}
        </div>
      </details>
    </fieldset>
  )
}

export default function ArmyFinder({ army, setArmy, combo, setCombo, solved, onShowBank, children }) {
  const [warn, setWarn] = useState(null)
  const set = (patch) => setArmy((a) => ({ ...a, ...patch }))
  const setOn = (keys, on) => setArmy((a) => ({ ...a, on: on ? [...new Set([...a.on, ...keys])] : a.on.filter((k) => !keys.includes(k)) }))
  const { rank, ids, accounts, pay } = solved
  const group = (g) => groupItems(banks, g)
  const [first] = group('first')
  const club = group('event').find((i) => i.key === 'kb:club')
  const otherEvents = group('event').filter((i) => i !== club)
  const auto = combo.ids === null
  const swap = (i, id) => setCombo((c) => ({ ...c, ids: ids.map((x, j) => (j === i ? id : x)) }))
  const amount = (i, v) => {
    const r = limitAmount(combo.amounts, i, v)
    setCombo((c) => ({ ...c, amounts: r.amounts }))
    setWarn(r.limited ? `두 은행 합계는 월 ${PERSON_MAX}만 원까지라서 ${r.max}만 원으로 맞췄어요. 더 넣으려면 다른 은행 금액을 먼저 줄여 주세요.` : null)
  }
  const withBank = (g) => [...new Set(group(g).map((i) => i.bank))].map((b) => ({ id: b.id, label: `${b.name} (+${pp(group(g).find((i) => i.bank === b).x.rate)})` }))
  const single = (item) => { const ok = isOpen(item.x) && fits(item.x, { months: army.months }); return { checked: ok && army.on.includes(item.key), disabled: !ok, onChange: (v) => setOn([item.key], v), end: `+${pp(item.x.rate)}` } }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        <section className="card space-y-5">
          <h3 className="h2">내 조건으로 군적금 TOP 2 은행 자동 찾기</h3>
          <Choice label="복무 형태" value={data.services.find((s) => s.months === army.months)?.id} onChange={(id) => set({ months: data.services.find((s) => s.id === id).months })}
            options={data.services.map((s) => ({ id: s.id, label: s.label, sub: `${s.months}개월` }))} />
          <SliderField id="army-months" label="가입 기간" unit="개월" value={army.months} min={P.minMonths} max={P.maxMonths} step={1} onChange={(months) => set({ months })} hint="기간에 따라 은행별 기본금리가 달라져요. 늦게 가입한다면 남은 복무기간으로 바꿔 주세요." />
          <div>
            <Select label="군 급여를 받을 은행" value={army.salaryBank} onChange={(salaryBank) => set({ salaryBank })}
              options={[{ id: 'auto', label: '자동: 가장 유리한 은행 한 곳' }, { id: '', label: '급여이체 안 함' }, ...withBank('salary')]} />
            <p className="mt-1.5 text-sm text-sub">군 급여는 한 통장으로만 들어와서, 급여이체 우대는 한 은행에만 더해요.</p>
          </div>
          <div>
            <Select label="주택청약계좌를 가진 은행" value={army.housingBank} onChange={(housingBank) => set({ housingBank })} options={[{ id: '', label: '없음 (또는 목록에 없는 은행)' }, ...withBank('housing')]} />
            <p className="mt-1.5 text-sm text-sub">청약통장은 전 금융기관에 하나만 만들 수 있어서, 고른 은행의 우대만 더해요.</p>
          </div>
          <div className="space-y-2">
            <Check {...single(first)} label="우체국 적금이 처음이에요" hint="최근 6개월 안에 우체국 적금을 가진 적이 없으면 돼요." />
            <div>
              <Check {...single(club)} label="KB 밀리터리클럽에 가입할 수 있어요" hint={`이벤트 · ${club.x.until.replaceAll('-', '.')}까지 가입`} />
              <div className="mt-1 flex justify-end"><Tip label="밀리터리클럽 조건 보기">{club.x.period} {club.x.caution} (국민은행 상품 페이지 {bankOf('kb').lastUpdated} 확인)</Tip></div>
            </div>
            <Check checked={army.special} onChange={(special) => set({ special })} label="기초생활수급자예요" badge={<Tag>특별 우대</Tag>} hint="일반 우대와 따로 계산해서 보여 드려요. 증빙서류가 필요해요." />
          </div>
          <Group title="체크카드·나라사랑카드 실적" sub="필요한 금액과 횟수가 은행마다 달라요." items={group('card')} army={army} setOn={setOn} allLabel="모든 은행 가능" noneLabel="모든 은행 불가" />
          <Group title="적금 자동이체" sub="우리은행은 인정 기간의 절반 이상, 광주은행은 5번 이상이에요. 우체국 횟수는 확인이 필요해요." items={group('autosave')} army={army} setOn={setOn} />
          <Group title="간단한 부가 조건" sub="마케팅 동의, 이체 횟수, 다른 적금 가입 등이에요. 비대면 가입·오픈뱅킹·쿠폰 우대는 현재 공시에 없어요." items={group('easy')} army={army} setOn={setOn} />
          {otherEvents.length > 0 && <Group title="그 밖의 기간 한정 우대" items={otherEvents} army={army} setOn={setOn} />}
        </section>

        <section id="army-result" className="scroll-mt-20 space-y-4 rounded-2xl bg-navy p-5 text-white sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg font-bold">{auto ? '내 조건 추천 TOP 2' : '직접 고른 두 은행'}</h3>
            {!auto && <button type="button" onClick={() => { setCombo({ ids: null, amounts: [BANK_MAX, PERSON_MAX - BANK_MAX] }); setWarn(null) }} className="min-h-11 rounded-xl border border-white/40 px-3 font-semibold">추천 TOP 2로 되돌리기</button>}
          </div>
          {accounts.map((a, i) => (
            <div key={i} className="rounded-xl bg-white p-4 text-ink">
              <div className="flex items-center justify-between gap-3">
                <span className={`rounded-md px-2 py-0.5 font-bold text-white ${i ? 'bg-brand' : 'bg-[#a34f00]'}`}>{auto ? `${i + 1}순위 추천` : `${i + 1}번째 은행`}</span>
                <span className="num text-2xl font-extrabold text-brand">연 {pct2(a.rate)}</span>
              </div>
              <div className="mt-3"><Select label={<span className="sr-only">{i + 1}번째 은행 바꾸기</span>} value={ids[i]} onChange={(id) => swap(i, id)} options={banks.map((b) => ({ id: b.id, label: b.name, disabled: b.id === ids[1 - i] }))} /></div>
              <p className="num mt-2 text-sm leading-relaxed text-sub">기본 {pct2(a.base)}{a.items.filter((x) => x.applied > 0).map((x) => ` + ${x.x.name} ${pp(x.applied)}${{ special: ' [특별]', event: ' [이벤트]' }[x.x.kind] ?? ''}`)}{a.over > 0 && ` (한도 초과 ${pp(a.over)} 제외)`}</p>
              <div className="mt-3"><SliderField id={`army-amount-${i}`} label="월 납입액" unit="만 원" value={combo.amounts[i]} min={0} max={BANK_MAX} step={P.step} onChange={(v) => amount(i, v)} /></div>
              <button type="button" onClick={() => onShowBank(ids[i])} className="min-h-11 font-semibold text-brand underline underline-offset-4">{short(a.bank.name)} 자세한 조건 보기</button>
            </div>
          ))}
          {warn && <p role="alert" className="rounded-xl bg-[#fff3e6] p-3 text-ink">{warn}</p>}
          {auto && rank.sameSalary.length > 0 && <p className="text-sm leading-relaxed text-white/80">급여를 {rank.sameSalary.map((r) => bankOf(r.salaryAt).name).join(', ')}으로 받고 {rank.sameSalary.map((r) => r.pair.map((id) => short(bankOf(id).name)).join('+')).join(', ')} 조합을 골라도 받는 금액은 같아요.</p>}
          <div aria-live="polite">
            <p className="text-white/80">전역할 때 예상 수령액</p>
            <p className="num mt-1 text-4xl font-extrabold tracking-tight sm:text-5xl">{manwon(pay.total)}</p>
            <p className="num mt-1 text-white/80">매월 {pay.monthly}만 원 × {army.months}개월 · 가중평균 연 {pct2(pay.averageRate)}</p>
          </div>
          <dl className="num space-y-2.5 border-t border-white/20 pt-4">
            {[['내가 넣은 원금', pay.principal], ...accounts.map((a, i) => [`${a.bank.name} 비과세 이자`, pay.interests[i]]), ['정부 매칭지원금 (100%)', pay.matching], ['총 수령액', pay.total]].map(([k, v], i, l) => (
              <div key={k} className={`flex items-baseline justify-between gap-4 ${i === l.length - 1 ? 'border-t border-white/20 pt-2.5 text-lg font-bold' : ''}`}><dt className={i === l.length - 1 ? '' : 'text-white/80'}>{k}</dt><dd className="font-semibold">{won(v)}</dd></div>
            ))}
          </dl>
          {children}
          <div className="text-sm leading-relaxed text-white/80"><p>매칭지원금은 만기 해지 뒤 정부가 따로 지급해요.</p><Disclaimer /></div>
        </section>
      </div>

      <p className="rounded-xl bg-[#fff3e6] p-4 leading-relaxed"><strong>2027년에 가입한다면:</strong> {P.tax}</p>

      <section className="card">
        <h3 className="h2">내 예상 금리 순위표 <span className="num font-normal text-sub">({army.months}개월 기준)</span></h3>
        <p className="mt-1 text-sub">1순위에 30만 원, 나머지는 25만 원을 넣는다고 보고 계산했어요. {rank.salaryAt ? `급여이체 우대는 ${bankOf(rank.salaryAt).name}에만 들어 있어요.` : ''} <span className="md:hidden">표는 옆으로 밀어서 볼 수 있어요.</span></p>
        <div className="-mx-5 mt-3 overflow-x-auto px-5 sm:mx-0 sm:px-0" tabIndex={0} role="region" aria-label="내 예상 금리 순위표">
          <table className="num w-full min-w-[40rem] border-separate border-spacing-0 text-right">
            <thead><tr className="text-sm text-sub">{['은행', '내 예상 금리', '기본금리', '일반 우대', '특별 우대', '이벤트'].map((h, i) => <th key={h} className={`border-b border-line px-2 py-2 font-semibold ${i ? '' : 'sticky left-0 z-10 bg-white pl-0 text-left'}`}>{h}</th>)}</tr></thead>
            <tbody>{rank.rows.map((r, i) => (
              <tr key={r.bank.id}>
                <th className="sticky left-0 z-10 border-b border-line bg-white py-1 pr-2 text-left font-semibold">
                  <button type="button" onClick={() => onShowBank(r.bank.id)} className="min-h-11 text-left"><span className="mr-2 inline-block w-5 text-right text-sub">{rank.rows.findIndex((o) => o.rate === r.rate) + 1}</span><span className="text-brand underline underline-offset-4">{r.bank.name}</span></button>
                  {r.place && <span className={`ml-2 inline-block rounded-md px-2 py-0.5 text-sm font-bold text-white ${r.place === 1 ? 'bg-[#a34f00]' : 'bg-brand'}`}>{r.tied ? '공동 ' : ''}{r.place}순위</span>}
                </th>
                <td className="border-b border-line px-2 text-lg font-bold">{pct2(r.rate)}</td><td className="border-b border-line px-2">{pct2(r.base)}</td>
                {[r.general, r.special, r.event].map((v, k) => <td key={k} className="border-b border-line px-2">{v ? `+${pp(v)}` : '-'}</td>)}
              </tr>
            ))}</tbody>
          </table>
        </div>
      </section>
      <ArmyIntro />
    </div>
  )
}

/** 저장할 때 함께 남기는 조건 요약 */
export function conditionSummary(army, accounts) {
  const names = [...new Set(accounts.flatMap((a) => a.items.filter((i) => i.applied > 0).map((i) => (i.x.name.startsWith(short(a.bank.name)) ? i.x.name : `${short(a.bank.name)} ${i.x.name}`))))]
  return names.length ? names : ['적용된 우대조건 없음']
}
export const comboName = (combo, accounts) => `${combo.ids ? '' : '추천 TOP2 '}${accounts.map((a) => short(a.bank.name)).join('+')}`
