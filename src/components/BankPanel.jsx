import { bankDifficulty, bestRates, breakdown, extraInterest, fits, isOpen } from '../lib/bankRates.js'
import { manwon, pct2, pp } from '../lib/format.js'
import { PRODUCTS } from '../products.js'
import { Tip } from './controls.jsx'
import RateBar from './RateBar.jsx'

const TONE = { 쉬움: 'bg-[#e3f5ee] text-[#0b5c46]', 보통: 'bg-tint text-brand', 까다로움: 'bg-[#fdeaea] text-[#a02525]' }
export const Badge = ({ level }) => <span className={`inline-block whitespace-nowrap rounded-md px-2 py-0.5 text-sm font-semibold ${TONE[level] ?? 'bg-line'}`}>{level ?? '조건 없음'}</span>
export const Tag = ({ children }) => <span className="inline-block rounded-md bg-[#fff3e6] px-2 py-0.5 text-sm font-semibold text-ink">{children}</span>


export const ProductTag = ({ entry }) => <span className={`mr-1 inline-block rounded-md px-2 py-0.5 align-middle text-sm font-semibold ${entry.product === 'youth' ? 'bg-tint text-brand' : 'bg-[#e9efe2] text-[#3d5226]'}`}>{entry.tag}</span>

function PercentTip() {
  return <Tip label="%p란?">기본 5.0%에 +0.5%p가 붙으면 5.5%가 된다는 뜻입니다.</Tip>
}

const Source = ({ bank }) => (
  <div className="mt-5 border-t border-line pt-4 text-sm leading-relaxed text-sub">
    <p>기준일 {bank.lastUpdated}{bank.bankUpdated && ` · 은행이 자료를 낸 날 ${bank.bankUpdated}`} · {bank.detail}</p>
    <p className="mt-1 flex flex-wrap gap-x-4">
      <a className="link py-1" href={bank.sourceUrl} target="_blank" rel="noreferrer">금리 공식 출처</a>
      {bank.productUrl && bank.productUrl !== bank.sourceUrl && <a className="link py-1" href={bank.productUrl} target="_blank" rel="noreferrer">은행 공식 페이지</a>}
      <a className="link py-1" href={`tel:${bank.phone}`}>문의 {bank.phone}</a>
    </p>
  </div>
)

/**
 * 고른 은행 한 곳의 우대금리 패널 (두 적금 공용)
 * checked: 체크된 조건 id 모음, onSet({ 조건id: true/false }), money = { weighted, note }
 */
export default function BankPanel({ entry, ctx, checked, onSet, money, onUse, note }) {
  const { bank } = entry
  const { terms } = PRODUCTS[entry.product].data
  if (bank.status !== '공시됨') return (
    <section className="card">
      <h3 className="text-xl font-bold"><ProductTag entry={entry} /> {bank.name} <Tag>{bank.status}</Tag></h3>
      {bank.notes.map((n) => <p key={n} className="mt-2">{n}</p>)}
      <Source bank={bank} />
    </section>
  )
  const mine = breakdown(bank, checked, ctx)
  const best = bestRates(bank, ctx)
  const can = (x) => isOpen(x, ctx) && fits(x, ctx)
  const kinds = (k) => bank.conditions.filter((x) => x.kind === k)
  const rateItem = (x) => mine.items.find((i) => i.x.id === x.id)
  const change = (x, on) => onSet({ ...(on && x.exclusive ? Object.fromEntries(bank.conditions.filter((y) => y.exclusive === x.exclusive).map((y) => [y.id, false])) : {}), [x.id]: on })
  const normal = bank.conditions.filter((x) => !x.auto && can(x) && (x.kind === 'common' || x.kind === 'general'))
  const bigger = (x) => !x.exclusive || !normal.some((y) => y.exclusive === x.exclusive && y.rate > x.rate)
  const setAll = (on) => onSet(Object.fromEntries((on ? normal : bank.conditions).map((x) => [x.id, on && bigger(x)])))
  const list = (items) => items.map((x) => <Condition key={x.id} x={x} bank={bank} ctx={ctx} on={checked.has(x.id)} item={rateItem(x)} onChange={(v) => change(x, v)} />)
  const capNote = bank.conditions.reduce((a, x) => a + (x.exclusive && !bigger(x) ? 0 : Math.round(x.rate * 100)), 0) / 100

  return (
    <section aria-label={`${bank.name} 우대금리`} className="card">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div>
          <h3 className="text-xl font-bold"><ProductTag entry={entry} /> {bank.name}</h3>
          <p className="mt-2 flex flex-wrap gap-1.5">
            <Badge level={bankDifficulty(bank)} />
            {kinds('special').map((x) => <Tag key={x.id}>{x.name} 별도 +{pp(x.rate)}</Tag>)}
            {kinds('event').map((x) => <Tag key={x.id}>{isOpen(x, ctx) ? '이벤트' : '마감된 이벤트'} 별도 +{pp(x.rate)}</Tag>)}
          </p>
        </div>
        <PercentTip />
      </div>
      <p className="num mt-3 text-sub">기본 {pct2(mine.base)} + 일반 우대 최대 {pp(best.general.bonus)} = 일반 최고 <strong className="text-ink">{pct2(best.general.rate)}</strong></p>

      <div className="mt-5 rounded-xl bg-bg p-4 sm:p-5">
        <p className="num text-lg font-bold" aria-live="polite">현재 예상 적용 금리 연 {pct2(mine.rate)} <span className="font-semibold text-brand">(기본 대비 +{pp(mine.bonus)} 상승)</span></p>
        <RateBar bank={bank} result={mine} max={Math.max(best.all.rate, mine.rate + mine.over)} />
        {mine.over > 0 && (
          <p className="num mt-4 rounded-xl border-l-4 border-[#d97310] bg-[#fff3e6] p-4 leading-relaxed">
            선택한 조건의 단순 합계는 <strong>+{pp(mine.raw)}</strong>이지만, {capReason(bank, mine)} 초과분 <strong>{pp(mine.over)}</strong>는 추가 적용되지 않습니다.
          </p>
        )}
        {mine.bonus > 0 && <p className="num mt-4 leading-relaxed">기본금리만 받을 때보다 만기 이자가 <strong>약 +{manwon1(extraInterest(money.weighted, mine.bonus))}</strong> 더 늘어납니다. <span className="text-sub">({money.note})</span></p>}
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={() => onUse(mine.rate)} className="min-h-12 w-full rounded-xl bg-brand px-4 font-bold text-white sm:w-auto">이 은행 금리로 바로 시뮬레이션 계산하기</button>
          {normal.length > 0 && <>
            <button type="button" onClick={() => setAll(true)} className="min-h-12 flex-1 rounded-xl border border-line bg-white px-4 font-semibold sm:flex-none">일반 조건 모두 선택</button>
            <button type="button" onClick={() => setAll(false)} className="min-h-12 flex-1 rounded-xl border border-line bg-white px-4 font-semibold sm:flex-none">모두 해제</button>
          </>}
        </div>
        {note && <p className="mt-3 text-sm text-sub">{note}</p>}
      </div>

      <Layer title="기본금리" value={`연 ${pct2(mine.base)}`} sub={terms ? `가입 기간이 길수록 높아져요. 지금은 ${ctx.months}개월 기준으로 비교하고 있어요.` : '조건 없이 누구나 받는 금리예요. 3년 동안 바뀌지 않아요.'}>
        {terms && (
          <dl className="num mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
            {terms.map((t, i) => {
              const now = i === terms.findLastIndex((y) => ctx.months >= y.from)
              return <div key={t.from} className={`rounded-xl px-3 py-2 ${now ? 'bg-tint font-bold text-brand' : 'bg-bg'}`}><dt className="text-sm">{t.label}{now && ' (선택)'}</dt><dd>{pct2(bank.baseRates[i])}</dd></div>
            })}
          </dl>
        )}
      </Layer>
      {kinds('common').length > 0 && <Layer title="공통 우대금리" sub="모든 은행이 똑같이 주는 우대예요.">{list(kinds('common'))}</Layer>}
      <Layer title="은행별 일반 우대금리" sub={kinds('general').length ? '누구나 도전할 수 있는 거래 조건이에요.' : '공시된 우대조건이 없어요.'}>{list(kinds('general'))}</Layer>
      {kinds('special').length > 0 && <Layer special title="특별·취약계층 우대금리" sub="자격이 있는 분만 받을 수 있어서 일반 최고금리에 넣지 않았어요.">{list(kinds('special'))}</Layer>}
      {kinds('event').length > 0 && <Layer special title="기간 한정 이벤트 금리" sub="정해진 기간에 가입한 분만 받을 수 있어서 일반 최고금리에 넣지 않았어요.">{list(kinds('event'))}</Layer>}

      {(bank.bonusCap != null && capNote > bank.bonusCap + 1e-9 || bank.notes.length > 0) && (
        <ul className="num mt-5 list-disc space-y-1.5 pl-5 leading-relaxed">
          {bank.bonusCap != null && capNote > bank.bonusCap + 1e-9 && <li>조건을 모두 더하면 +{pp(capNote)}지만, 이 은행은 최대 +{pp(bank.bonusCap)}까지만 인정해요.</li>}
          {bank.notes.map((n) => <li key={n}>{n}</li>)}
        </ul>
      )}
      {bank.perks?.length > 0 && <><h4 className="mt-5 font-bold">부가 혜택</h4><ul className="mt-2 list-disc space-y-1 pl-5">{bank.perks.map((x) => <li key={x}>{x}</li>)}</ul></>}
      {bank.onlineSocial && <p className="mt-4"><strong>비대면 가입</strong> 현역·상근예비역은 나라사랑포털 앱에서 확인, 사회복무요원은 {bank.onlineSocial}</p>}
      <Source bank={bank} />
    </section>
  )
}

const manwon1 = (v) => (v < 100000 ? `${(v / 10000).toFixed(1)}만 원` : manwon(v))

/** 어떤 한도에 걸렸는지 문장으로 */
function capReason(bank, result) {
  const full = Object.entries(bank.groupCaps ?? {}).filter(([g, cap]) => result.items.some((i) => i.x.group === g && i.cut > 0) && cap < bank.bonusCap)
  if (full.length) return full.map(([g, cap]) => `${bank.groupNames[g]}의 묶음 한도가 +${pp(cap)}라서`).join(', ')
  return `이 은행의 최대 우대 한도는 +${pp(bank.bonusCap)}라서`
}

const Layer = ({ title, value, sub, special, children }) => (
  <section className={`mt-5 ${special ? 'rounded-xl border-2 border-dashed border-[#e8a35c] p-4' : ''}`}>
    <h4 className="num flex flex-wrap items-baseline justify-between gap-x-3 text-lg font-bold"><span>{title}</span>{value && <span>{value}</span>}</h4>
    {sub && <p className="text-sm text-sub">{sub}</p>}
    {children}
  </section>
)

const CHECK = '공식 상품설명서 확인 필요'

function Condition({ x, bank, ctx, on, item, onChange }) {
  const open = isOpen(x, ctx)
  const fit = fits(x, ctx)
  const id = `c-${ctx.terms ? 'a' : 'y'}-${bank.id}-${x.id}`
  const link = <a className="link" href={bank.productUrl ?? bank.sourceUrl} target="_blank" rel="noreferrer">{CHECK}</a>
  return (
    <div className="border-b border-line py-4 last:border-0">
      <label htmlFor={id} className={`flex min-h-11 items-center gap-3 ${open && fit && !x.auto ? 'cursor-pointer' : ''}`}>
        <input id={id} type="checkbox" className="size-6 shrink-0 accent-brand" checked={on} disabled={!open || !fit || x.auto} onChange={(e) => onChange(e.target.checked)} />
        <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1"><strong>{x.name}</strong><Badge level={x.difficulty} /></span>
        <span className="num shrink-0 text-lg font-bold">+{pp(x.rate)}</span>
      </label>
      {!open && <p className="ml-9 mt-1 font-semibold text-[#a02525]">새로 가입하는 분은 지금 받을 수 없어요.</p>}
      {open && !fit && <p className="ml-9 mt-1 font-semibold text-[#a02525]">{ctx.months}개월 가입으로는 받을 수 없어요. {x.minMonths}개월 이상 가입해야 해요.</p>}
      {item?.cut > 0 && <p className="num ml-9 mt-1 font-semibold text-[#9a4b00]">{item.applied ? `한도 때문에 이 중 ${pp(item.applied)}만 적용됐어요.` : '우대 한도가 이미 차서 더해지지 않았어요.'}</p>}
      <dl className="mt-2 space-y-2 leading-relaxed sm:ml-9">
        <Info label="인정 기준">{x.criteria}{bank.detail !== '은행 원문 확인' && x.kind !== 'common' && !x.auto && <span className="block text-sub">세부 인정 기준: {link}</span>}</Info>
        <Info label="유지 기간">{x.period ?? link}</Info>
        <Info label="주의할 점">{x.caution ?? link}</Info>
        <Info label="추천 팁"><span className="font-semibold">{x.tip}</span></Info>
      </dl>
    </div>
  )
}
const Info = ({ label, children }) => <div className="sm:grid sm:grid-cols-[5.5rem_1fr]"><dt className="font-semibold text-sub">{label}</dt><dd>{children}</dd></div>
