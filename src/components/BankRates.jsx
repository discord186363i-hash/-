import { bankDifficulty, bestRates, breakdown, checkedConditions, extraInterest, fits, isOpen, needsCard, today } from '../lib/bankRates.js'
import { manwon, pct2, pp } from '../lib/format.js'
import { CheckGrid, Choice, Select, toggled } from './controls.jsx'
import RateBar from './RateBar.jsx'

const SORTS = [{ id: 'max', label: '최고 금리순' }, { id: 'mine', label: '내 예상 금리순' }, { id: 'nocard', label: '카드 실적 없는 곳 우선' }, { id: 'name', label: '이름순' }]
const TONE = { 쉬움: 'bg-[#e3f5ee] text-[#0b5c46]', 보통: 'bg-tint text-brand', 까다로움: 'bg-[#fdeaea] text-[#a02525]' }
export const Badge = ({ level }) => <span className={`inline-block whitespace-nowrap rounded-md px-2 py-0.5 text-sm font-semibold ${TONE[level] ?? 'bg-line'}`}>{level ?? '조건 없음'}</span>
const Tag = ({ children }) => <span className="inline-block rounded-md bg-[#fff3e6] px-2 py-0.5 text-sm font-semibold text-ink">{children}</span>

/**
 * 은행별 금리 화면 (청년미래적금·군적금 공용)
 * money = { weighted, note }: 추가 이자를 돈으로 바꿀 때 쓰는 납입 기준
 */
export default function BankRates({ data, months, pick, setPick, money, onUseRate, intro, periodPicker, footer }) {
  const { terms } = data
  const ctx = { terms, months, joined: pick.joined, date: today() }
  const set = (patch) => setPick((p) => ({ ...p, ...patch }))
  const open = data.banks.filter((b) => b.status === '공시됨')
  const soon = data.banks.filter((b) => b.status !== '공시됨')

  const rows = open.map((bank) => {
    const checked = checkedConditions(bank, pick, ctx)
    return { bank, checked, mine: breakdown(bank, checked, ctx), best: bestRates(bank, ctx), withClosed: bestRates(bank, { ...ctx, joined: true }).all.rate, cardFree: !bank.conditions.some(needsCard) }
  })
  const byName = (a, b) => a.bank.name.localeCompare(b.bank.name, 'ko')
  const order = {
    max: (a, b) => b.best.general.rate - a.best.general.rate || b.mine.rate - a.mine.rate,
    mine: (a, b) => b.mine.rate - a.mine.rate || b.best.general.rate - a.best.general.rate,
    nocard: (a, b) => b.cardFree - a.cardFree || b.best.noCard.rate - a.best.noCard.rate,
    name: byName,
  }[pick.sort]
  const sorted = [...rows].sort((a, b) => order(a, b) || byName(a, b))
  const jump = (id) => {
    const card = document.getElementById(`${data.id}-${id}`)
    card.open = true
    card.scrollIntoView({ block: 'start' })
  }
  const flip = (bank, patch) => setPick((p) => ({ ...p, overrides: { ...p.overrides, [bank.id]: { ...p.overrides[bank.id], ...patch } } }))
  const extra = data.banks.some((b) => b.conditions.some((x) => x.kind === 'special')) ? '특별·이벤트 포함' : '이벤트 포함'

  return (
    <div className="space-y-5">
      <p className="rounded-xl bg-tint p-4 leading-relaxed"><strong>%p(퍼센트포인트)란?</strong> 기본 5.0%에 +0.5%p가 붙으면 5.5%가 된다는 뜻입니다.</p>
      {intro}

      <section className="card space-y-5">
        <div>
          <h2 className="h2">내가 지킬 수 있는 조건을 골라 주세요</h2>
          <p className="mt-1 text-sub">고르면 아래 모든 은행의 ‘내 예상 금리’가 바로 바뀌어요. 몇 가지는 미리 골라 뒀어요.</p>
        </div>
        {periodPicker}
        <CheckGrid label="해당되는 것 모두" options={data.abilities} selected={pick.abilities} onToggle={(id) => set({ abilities: toggled(pick.abilities, id), overrides: {} })} cols="grid-cols-2 lg:grid-cols-4" />
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <Select label="주거래 은행 (첫 거래 우대에서 빠져요)" value={pick.mainBank} onChange={(mainBank) => set({ mainBank, overrides: {} })}
            options={[{ id: '', label: '선택 안 함' }, ...open.map((b) => ({ id: b.id, label: b.name }))]} />
          <Choice label="가입 시점" value={pick.joined ? 'y' : 'n'} onChange={(v) => set({ joined: v === 'y', overrides: {} })}
            options={[{ id: 'n', label: '새로 가입할 거예요' }, { id: 'y', label: '이미 가입했어요' }]} />
        </div>
      </section>

      <section className="card">
        <h2 className="h2">전체 은행 비교표 {terms && <span className="num font-normal text-sub">({months}개월 가입 기준)</span>}</h2>
        <p className="mt-1 text-sub">은행 이름을 누르면 자세한 조건으로 이동해요. <span className="md:hidden">표는 옆으로 밀어서 볼 수 있어요.</span></p>
        <div className="mt-4"><Choice label="정렬" value={pick.sort} onChange={(sort) => set({ sort })} options={SORTS} cols="grid-cols-2 md:grid-cols-4" /></div>
        <div className="-mx-5 mt-4 overflow-x-auto px-5 sm:mx-0 sm:px-0" tabIndex={0} role="region" aria-label="전체 은행 비교표">
          <table className="num w-full min-w-[46rem] border-separate border-spacing-0 text-right">
            <thead><tr className="text-sm text-sub">
              {['은행명', '기본금리', '일반 최대 우대', '일반 최고금리', `${extra} 최고`, '내 예상 금리', '난이도'].map((h, i) =>
                <th key={h} className={`border-b border-line px-2 py-2 font-semibold ${i ? '' : 'sticky left-0 z-10 bg-white pl-0 text-left'}`}>{h}</th>)}
            </tr></thead>
            <tbody>
              {sorted.map(({ bank, mine, best, withClosed, cardFree }) => (
                <tr key={bank.id}>
                  <th className="sticky left-0 z-10 border-b border-line bg-white pr-2 text-left font-semibold">
                    <button type="button" onClick={() => jump(bank.id)} className="min-h-12 text-left text-brand underline underline-offset-4">{bank.name}</button>
                    {pick.sort === 'nocard' && <span className="block pb-2 text-sm font-normal text-sub">{cardFree ? '카드 조건 없음' : `카드 없이 최고 ${pct2(best.noCard.rate)}`}</span>}
                  </th>
                  <Td>{pct2(mine.base)}</Td>
                  <Td>+{pp(best.general.bonus)}</Td>
                  <Td strong>{pct2(best.general.rate)}</Td>
                  <Td>{withClosed > best.general.rate ? pct2(withClosed) : '-'}{withClosed > best.all.rate && <span className="block text-sm text-sub">{best.all.rate > best.general.rate ? `지금은 ${pct2(best.all.rate)}` : '새 가입 불가'}</span>}</Td>
                  <Td strong><span className="text-brand">{pct2(mine.rate)}</span></Td>
                  <Td><Badge level={bankDifficulty(bank)} /></Td>
                </tr>
              ))}
              {soon.map((b) => (
                <tr key={b.id}><th className="sticky left-0 z-10 border-b border-line bg-white py-3 pr-2 text-left font-semibold">{b.name}</th><td colSpan={6} className="border-b border-line px-2 text-left text-sub">{b.status} · 금리는 공식 공시 확인 필요</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="h2">은행별 자세한 조건</h2>
        <p className="mt-1 text-sub">은행을 누르면 금리가 어떻게 올라가는지, 무엇을 지켜야 하는지 볼 수 있어요.</p>
        <div className="mt-4 space-y-3">
          {sorted.map((r) => <BankCard key={r.bank.id} row={r} data={data} ctx={ctx} main={r.bank.id === pick.mainBank} money={money} onFlip={flip} onUseRate={onUseRate} />)}
          {soon.map((b) => (
            <section key={b.id} className="card">
              <h3 className="text-lg font-bold">{b.name} <Tag>{b.status}</Tag></h3>
              {b.notes.map((n) => <p key={n} className="mt-2">{n}</p>)}
              <Source bank={b} />
            </section>
          ))}
        </div>
      </section>

      <section className="card space-y-2 text-sm leading-relaxed text-sub">
        <p>난이도는 유지 기간과 필요 금액을 보고 이 사이트가 정한 참고용 구분이에요. 은행 난이도는 은행별 일반 우대를 우대 폭에 따라 평균 낸 값이에요.</p>
        <p>모든 우대금리는 만기까지 유지했을 때만 받아요. 조건은 바뀔 수 있으니 가입 전에 은행 상품설명서를 꼭 확인하세요.</p>
        {footer}
        <p><a className="link" href={data.sourceUrl} target="_blank" rel="noreferrer">{data.sourceName}</a> {data.lastUpdated} 확인</p>
      </section>
    </div>
  )
}

const Td = ({ children, strong }) => <td className={`whitespace-nowrap border-b border-line px-2 py-3 ${strong ? 'font-bold' : ''}`}>{children}</td>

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

function BankCard({ row, data, ctx, main, money, onFlip, onUseRate }) {
  const { bank, checked, mine, best } = row
  const { terms } = data
  const can = (x) => isOpen(x, ctx) && fits(x, ctx)
  const kinds = (k) => bank.conditions.filter((x) => x.kind === k)
  const rateItem = (x) => mine.items.find((i) => i.x.id === x.id)
  const change = (x, on) => onFlip(bank, { ...(on && x.exclusive ? Object.fromEntries(bank.conditions.filter((y) => y.exclusive === x.exclusive).map((y) => [y.id, false])) : {}), [x.id]: on })
  const normal = bank.conditions.filter((x) => !x.auto && can(x) && (x.kind === 'common' || x.kind === 'general'))
  const bigger = (x) => !x.exclusive || !normal.some((y) => y.exclusive === x.exclusive && y.rate > x.rate)
  const setAll = (on) => onFlip(bank, Object.fromEntries((on ? normal : bank.conditions).map((x) => [x.id, on && bigger(x)])))
  const list = (items) => items.map((x) => <Condition key={x.id} x={x} bank={bank} ctx={ctx} on={checked.has(x.id)} item={rateItem(x)} onChange={(v) => change(x, v)} />)
  const capNote = bank.conditions.reduce((a, x) => a + (x.exclusive && !bigger(x) ? 0 : Math.round(x.rate * 100)), 0) / 100

  return (
    <details id={`${data.id}-${bank.id}`} className="card group scroll-mt-32">
      <summary className="grid list-none grid-cols-[1fr_auto_1rem] items-center gap-x-3 [&::-webkit-details-marker]:hidden md:grid-cols-[13rem_1fr_auto_1rem]">
        <span className="text-lg font-bold">{bank.name} {main && <Tag>주거래</Tag>}</span>
        <span className="num col-span-3 row-start-2 mt-2 text-sm text-sub md:col-span-1 md:col-start-2 md:row-start-1 md:mt-0">
          기본 {pct2(mine.base)} + 일반 우대 최대 {pp(best.general.bonus)} = 일반 최고 <strong className="text-ink">{pct2(best.general.rate)}</strong>
          <span className="mt-1.5 flex flex-wrap gap-1.5">
            <Badge level={bankDifficulty(bank)} />
            {kinds('special').map((x) => <Tag key={x.id}>{x.name} 별도 +{pp(x.rate)}</Tag>)}
            {kinds('event').map((x) => <Tag key={x.id}>{isOpen(x, ctx) ? '이벤트' : '마감된 이벤트'} 별도 +{pp(x.rate)}</Tag>)}
          </span>
        </span>
        <span className="num text-right md:col-start-3"><span className="block text-sm text-sub">내 예상</span><span className="text-xl font-extrabold text-brand">{pct2(mine.rate)}</span></span>
        <span aria-hidden="true" className="text-2xl text-sub transition-transform group-open:rotate-45 md:col-start-4">+</span>
      </summary>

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
          <button type="button" onClick={() => onUseRate(bank, mine.rate)} className="min-h-12 w-full rounded-xl bg-brand px-4 font-bold text-white sm:w-auto">이 금리로 시뮬레이터 계산하기</button>
          {normal.length > 0 && <>
            <button type="button" onClick={() => setAll(true)} className="min-h-12 flex-1 rounded-xl border border-line bg-white px-4 font-semibold sm:flex-none">일반 조건 모두 선택</button>
            <button type="button" onClick={() => setAll(false)} className="min-h-12 flex-1 rounded-xl border border-line bg-white px-4 font-semibold sm:flex-none">모두 해제</button>
          </>}
        </div>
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
    </details>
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
