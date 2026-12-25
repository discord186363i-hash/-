import { useEffect, useState } from 'react'
import { CATALOG, FILTERS, findEntry, PRODUCTS } from './products.js'
import BankPicker from './components/BankPicker.jsx'
import BankPanel from './components/BankPanel.jsx'
import CompareTable from './components/CompareTable.jsx'
import Simulator from './components/Simulator.jsx'
import ArmyFinder, { comboName, conditionSummary, solveArmy } from './components/ArmyFinder.jsx'
import SavedCombos, { SaveCombo } from './components/SavedCombos.jsx'
import Disclaimer from './components/Disclaimer.jsx'
import { CheckGrid, Choice, FoldCard, Select, Step, toggled } from './components/controls.jsx'
import policies from './data/policies.json'
import { armyChecked, groupOf, keyOf, newArmy } from './lib/army.js'
import { checkedConditions, today } from './lib/bankRates.js'
import { uniformPayments, weightedMonths } from './lib/calc.js'
import { resolvePlan } from './lib/plan.js'
import { addCombo, loadCombos, removeCombo, renameCombo, replaceCombo, storeCombos } from './lib/savedCombos.js'

const P = policies.product
const youth = PRODUCTS.youth.data
const armyData = PRODUCTS.army.data
const store = (() => { try { return window.localStorage } catch { return null } })()

// 주소 끝(#all, #youth, #army)으로 보기 선택을 기억. 예전 주소(#youth/banks 등)도 그대로 열림
const fromHash = () => FILTERS.find((f) => f.id === window.location.hash.slice(1).split('/')[0])?.id ?? 'all'
const jump = (id) => requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }))

export default function App() {
  const [filter, setFilter] = useState(fromHash)
  const [selected, setSelected] = useState({ all: 'youth:kb', youth: 'youth:kb', army: 'army:kb' })
  const [sim, setSim] = useState({
    basis: policies.defaultBasis,
    typeId: policies.bases[policies.defaultBasis].defaultType,
    rate: P.rateDefault,
    rateFrom: null,
    mode: 'even',
    monthly: P.monthlyDefault / 10000,
    months: P.termMonths,
    plan: { segments: [{ months: 12, amount: 300000 }], last: { mode: 'direct', amount: 500000, target: 18000000 } },
  })
  const [pick, setPick] = useState({ abilities: new Set(youth.defaultAbilities), overrides: {}, mainBank: '', joined: false })
  const [army, setArmy] = useState(() => newArmy(armyData.banks))
  const [combo, setCombo] = useState({ ids: null, amounts: [30, 25] }) // ids가 null이면 추천 TOP 2를 따라감
  const [saved, setSaved] = useState(() => loadCombos(store))
  const [baseId, setBaseId] = useState(null)
  const [editingId, setEditingId] = useState(null)
  const [stored, setStored] = useState(true)
  useEffect(() => { setStored(storeCombos(store, saved)) }, [saved])

  const has = { youth: filter !== 'army', army: filter !== 'youth' }
  const changeFilter = (id) => {
    setFilter(id)
    window.history.replaceState(null, '', `#${id}`)
  }
  const entries = CATALOG.filter((e) => has[e.product])
  const entry = findEntry(selected[filter])
  const choose = (key) => setSelected((s) => ({ ...s, [filter]: key, ...(filter === 'all' ? { [key.split(':')[0]]: key } : {}) }))
  const showBank = (key) => { choose(key); jump('panel') }

  // ---- 우대조건 체크: 상품이 달라도 같은 방식으로 다룸
  const youthCtx = { months: P.termMonths, joined: pick.joined, date: today() }
  const armyCtx = { terms: armyData.terms, months: army.months, date: today() }
  const solved = solveArmy(army, combo)
  // 은행 한 곳만 볼 때는 급여를 그 은행으로 받는다고 보고, 순위표에서는 한 곳에만 넣음
  const layers = {
    youth: {
      ctx: youthCtx,
      checkedOf: (b) => checkedConditions(b, pick, youthCtx),
      set: (b, patch) => setPick((p) => ({ ...p, overrides: { ...p.overrides, [b.id]: { ...p.overrides[b.id], ...patch } } })),
      use: (b, rate) => { setSim((s) => ({ ...s, rate, rateFrom: b.name })); jump('youth-sim') },
    },
    army: {
      ctx: armyCtx,
      checkedOf: (b) => armyChecked(b, army, army.salaryBank === 'auto' ? b.id : army.salaryBank),
      set: (b, patch) => setArmy((a) => {
        const next = { ...a, on: [...a.on] }
        for (const [id, on] of Object.entries(patch)) {
          const x = b.conditions.find((c) => c.id === id)
          const g = groupOf(x)
          if (g === 'salary') next.salaryBank = on ? b.id : ''
          else if (g === 'housing') { if (on) next.housingBank = b.id; else if (next.housingBank === b.id) next.housingBank = '' }
          else if (g === 'special') next.special = on
          else next.on = on ? [...new Set([...next.on, keyOf(b, x)])] : next.on.filter((k) => k !== keyOf(b, x))
        }
        return next
      }),
      use: (b) => {
        // 방금 본 금리가 그대로 나오도록 급여 은행을 이 은행으로 정하고 1번째에 30만 원을 넣음
        if (army.salaryBank === 'auto' && b.conditions.some((x) => groupOf(x) === 'salary')) setArmy((a) => ({ ...a, salaryBank: b.id }))
        const other = solved.ids.find((id) => id !== b.id)
        setCombo({ ids: [b.id, other], amounts: [30, 25] })
        jump('army-result')
      },
    },
  }
  const payments = sim.mode === 'even' ? uniformPayments(sim.monthly * 10000, sim.months, P.termMonths) : resolvePlan(sim.plan, P.termMonths, P.monthlyMax).payments
  const principal = payments.reduce((a, b) => a + b, 0) / 10000
  const money = {
    youth: { weighted: weightedMonths(payments), note: sim.mode === 'even' && sim.months === P.termMonths ? `월 ${sim.monthly}만 원씩 36개월 기준` : `아래 납입 계획, 원금 ${principal.toLocaleString()}만 원 기준` },
    army: { weighted: (300000 * army.months * (army.months + 1)) / 2, note: `월 30만 원씩 ${army.months}개월 기준` },
  }
  const layer = layers[entry.product]
  const updated = [policies.lastUpdated, youth.lastUpdated, armyData.lastUpdated].sort().at(-1)

  // ---- 조합 저장
  const snapshot = (name) => ({
    id: `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    name,
    months: army.months,
    banks: solved.accounts.map((a, i) => ({ id: a.bank.id, name: a.bank.name, amount: a.amount, base: a.base, bonus: a.bonus, rate: a.rate, interest: solved.pay.interests[i] })),
    ...solved.pay,
    conditions: conditionSummary(army, solved.accounts),
    // 다시 불러왔을 때 같은 결과가 나오도록 급여 은행을 확정해서 남김
    army: { ...army, salaryBank: solved.accounts.find((a) => a.items.some((i) => groupOf(i.x) === 'salary'))?.bank.id ?? (army.salaryBank === 'auto' ? '' : army.salaryBank) },
  })
  const editing = saved.find((c) => c.id === editingId)
  const loadCombo = (c) => {
    setArmy({ ...newArmy(armyData.banks), ...c.army })
    setCombo({ ids: c.banks.map((b) => b.id), amounts: c.banks.map((b) => b.amount) })
    setEditingId(c.id)
    jump('army-result')
  }
  let step = 0

  return (
    <>
      <header className="bg-navy text-white">
        <div className="mx-auto max-w-6xl px-4 pb-6 pt-6 sm:pt-8">
          <h1 className="text-2xl font-extrabold sm:text-3xl">청년미래적금·군적금 통합 계산기</h1>
          <p className="mt-2 text-white/80">은행을 고르고, 지킬 수 있는 조건을 체크하면 예상 수령액이 나와요.</p>
          <p className="mt-1 text-sm text-white/80">공식 자료 확인일 {updated}</p>
        </div>
      </header>
      <div className="sticky top-0 z-20 border-b border-line bg-white">
        <div role="group" aria-label="보기 전환" className="mx-auto flex max-w-6xl gap-2 px-4 py-2">
          {FILTERS.map((f) => (
            <button key={f.id} type="button" aria-pressed={filter === f.id} onClick={() => changeFilter(f.id)}
              className={`min-h-11 rounded-full border px-4 font-semibold ${filter === f.id ? 'border-brand bg-brand text-white' : 'border-line bg-white text-ink'}`}>{f.label}</button>
          ))}
        </div>
      </div>

      <main className="mx-auto max-w-6xl space-y-10 px-4 py-6 sm:py-8">
        <section className="space-y-4">
          <Step n={++step} title="은행 고르기" sub="이름을 검색하거나 빠른 선택을 눌러 주세요." />
          <BankPicker entries={entries} filter={filter} value={entry} onPick={choose} />
          {filter === 'all' && (
            <p className="flex flex-wrap gap-x-5">
              {[['youth-sim', '청년미래적금 수령액 계산으로 이동'], ['army-find', '군적금 TOP 2 찾기로 이동']].map(([id, label]) => <button key={id} type="button" onClick={() => jump(id)} className="min-h-11 font-semibold text-brand underline underline-offset-4">{label}</button>)}
            </p>
          )}
        </section>

        <section id="panel" className="scroll-mt-20 space-y-4">
          <Step n={++step} title="우대금리 확인하고 체크하기" sub="지킬 수 있는 조건을 켜고 끄면 예상 금리가 바로 바뀌어요." />
          <BankPanel key={entry.key} entry={entry} ctx={layer.ctx} checked={layer.checkedOf(entry.bank)} onSet={(patch) => layer.set(entry.bank, patch)} money={money[entry.product]} onUse={(rate) => layer.use(entry.bank, rate)}
            note={entry.product === 'army' ? '여기에서 켠 조건은 아래 군적금 TOP 2 계산에도 똑같이 반영돼요. 급여이체와 주택청약 우대는 은행 한 곳에서만 받을 수 있어요.' : null} />
          <FoldCard title="전체 은행 비교표" sub="모든 은행의 금리를 한 표에서 비교해요. 은행 이름을 누르면 위에 자세히 나와요.">
            {has.youth && <>
              <div className="mt-5 space-y-5">
                <CheckGrid label="청년미래적금에서 지킬 수 있는 조건" options={youth.abilities} selected={pick.abilities} onToggle={(id) => setPick((p) => ({ ...p, abilities: toggled(p.abilities, id), overrides: {} }))} cols="grid-cols-2 lg:grid-cols-4" />
                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                  <Select label="주거래 은행 (첫 거래 우대에서 빠져요)" value={pick.mainBank} onChange={(mainBank) => setPick((p) => ({ ...p, mainBank, overrides: {} }))}
                    options={[{ id: '', label: '선택 안 함' }, ...youth.banks.filter((b) => b.status === '공시됨').map((b) => ({ id: b.id, label: b.name }))]} />
                  <Choice label="가입 시점" value={pick.joined ? 'y' : 'n'} onChange={(v) => setPick((p) => ({ ...p, joined: v === 'y', overrides: {} }))} options={[{ id: 'n', label: '새로 가입할 거예요' }, { id: 'y', label: '이미 가입했어요' }]} />
                </div>
              </div>
              <CompareTable title="청년미래적금 비교표" banks={youth.banks} ctx={youthCtx} checkedOf={layers.youth.checkedOf} onPick={(b) => showBank(`youth:${b.id}`)} />
            </>}
            {has.army && <CompareTable title={`군적금 비교표 (${army.months}개월 기준)`} banks={armyData.banks} ctx={armyCtx} checkedOf={layers.army.checkedOf} onPick={(b) => showBank(`army:${b.id}`)} />}
            <p className="mt-4 text-sm text-sub">군적금의 ‘내 예상 금리’는 급여를 그 은행으로 받는다고 보고 은행마다 따로 계산한 값이에요. 난이도는 유지 기간과 필요 금액을 보고 이 사이트가 정한 참고용 구분이에요.</p>
          </FoldCard>
        </section>

        {has.youth && (
          <section id="youth-sim" className="scroll-mt-20 space-y-4">
            <Step n={++step} title="청년미래적금 예상 수령액" sub="매달 같은 금액으로, 또는 기간마다 다른 금액으로 계산해요." />
            <Simulator state={sim} setState={setSim} onOpenBanks={() => { if (entry.product === 'army') choose(selected.youth); jump('panel') }} />
          </section>
        )}

        {has.army && <>
          <section id="army-find" className="scroll-mt-20 space-y-4">
            <Step n={++step} title="군적금(장병내일준비적금) 예상 수령액" sub="내 조건을 체크하면 가장 유리한 두 은행을 자동으로 찾아 드려요." />
            <ArmyFinder army={army} setArmy={setArmy} combo={combo} setCombo={setCombo} solved={solved} onShowBank={(id) => showBank(`army:${id}`)}>
              <SaveCombo list={saved} defaultName={comboName(combo, solved.accounts)} editing={editing}
                onAdd={(name) => { const r = addCombo(saved, snapshot(name)); if (r.ok) setSaved(r.list) }}
                onReplace={(id, name) => { setSaved((l) => replaceCombo(l, id, snapshot(name))); setEditingId(null) }} />
            </ArmyFinder>
          </section>
          <section id="saved" className="scroll-mt-20 space-y-4">
            <Step n={++step} title="저장한 조합 비교함 (최대 5개)" sub="군적금 두 은행 조합끼리 받는 금액이 얼마나 다른지 비교해요." />
            <SavedCombos list={saved} baseId={baseId} setBaseId={setBaseId} stored={stored} onLoad={loadCombo} onRename={(id, name) => setSaved((l) => renameCombo(l, id, name))}
              onRemove={(id) => setSaved((l) => removeCombo(l, id))} onClear={() => { setSaved([]); setBaseId(null); setEditingId(null) }} />
          </section>
        </>}
      </main>

      <footer className="border-t border-line bg-white">
        <div className="mx-auto max-w-6xl space-y-2 px-4 py-8 text-sm leading-relaxed text-sub">
          <Disclaimer />
          <p>입력한 나이·소득 등은 외부 서버로 보내지 않고, 지금 보고 있는 브라우저 안에서만 계산돼요. 직접 저장한 군적금 조합만 이 기기의 브라우저에 남고, 언제든 지울 수 있어요.</p>
          <p>금리 출처: {Object.values(PRODUCTS).map((p, i) => <span key={p.id}>{i > 0 && ', '}<a className="link" href={p.data.sourceUrl} target="_blank" rel="noreferrer">{p.data.sourceName}</a></span>)}. 국방부 안내에는 기초생활수급자 추가 우대가 기업은행과 국민은행 두 곳으로 적혀 있지만 은행연합회 공시에는 더 많은 은행이 있으니, 가입할 은행에 꼭 확인하세요.</p>
          <p>정부나 금융기관이 운영하는 공식 사이트가 아니에요. 가입 전에 공식 공고를 꼭 확인하세요. 서민금융콜센터 국번 없이 1397</p>
        </div>
      </footer>
    </>
  )
}
