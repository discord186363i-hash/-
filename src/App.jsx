import { useState } from 'react'
import { MENU } from './menu.js'
import Simulator from './components/Simulator.jsx'
import BankRates from './components/BankRates.jsx'
import ArmyCalc, { ArmyIntro, ServicePicker } from './components/ArmyCalc.jsx'
import Disclaimer from './components/Disclaimer.jsx'
import policies from './data/policies.json'
import youthBanks from './data/banksYouthFuture.json'
import armyBanks from './data/banksMilitary.json'
import { uniformPayments, weightedMonths } from './lib/calc.js'
import { resolvePlan } from './lib/plan.js'

const P = policies.product
const youth = { ...youthBanks, id: 'y' }
const army = { ...armyBanks, id: 'a' }
const newPick = (data) => ({ abilities: new Set(data.defaultAbilities), overrides: {}, mainBank: '', joined: false, sort: 'max' })

// 주소 끝(#youth/banks)으로 화면을 기억
const fromHash = () => {
  const [top, sub] = window.location.hash.slice(1).split('/')
  const menu = MENU.find((m) => m.id === top) ?? MENU[0]
  return { top: menu.id, sub: menu.tabs.find((t) => t.id === sub)?.id ?? menu.tabs[0].id }
}

export default function App() {
  const [view, setView] = useState(fromHash)
  // 탭을 오가도 입력이 남아 있도록 모두 여기에서 보관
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
  const [youthPick, setYouthPick] = useState(() => newPick(youth))
  const [armyPick, setArmyPick] = useState(() => newPick(army))
  const [armyMonths, setArmyMonths] = useState(18)
  const [combo, setCombo] = useState({ ids: ['shinhan', 'kb'], amounts: [30, 25], manual: [null, null], shared: { salary: 0, housing: 1 } })

  const menu = MENU.find((m) => m.id === view.top)
  const go = (top, sub = MENU.find((m) => m.id === top).tabs[0].id) => {
    setView({ top, sub })
    window.history.replaceState(null, '', `#${top}/${sub}`)
    window.scrollTo(0, 0)
  }
  const useYouthRate = (bank, rate) => {
    setSim((s) => ({ ...s, rate, rateFrom: bank.name }))
    go('youth', 'calc')
  }
  // 고른 은행을 첫 번째 은행으로 넣고, 방금 본 금리가 그대로 적용되게 함
  const useArmyRate = (bank) => {
    setCombo((c) => ({ ids: [bank.id, c.ids[1] === bank.id ? c.ids[0] : c.ids[1]], amounts: [30, 25], manual: [null, null], shared: { salary: 0, housing: 0 } }))
    go('army', 'calc')
  }

  const payments = sim.mode === 'even' ? uniformPayments(sim.monthly * 10000, sim.months, P.termMonths) : resolvePlan(sim.plan, P.termMonths, P.monthlyMax).payments
  const principal = payments.reduce((a, b) => a + b, 0) / 10000
  const youthMoney = { weighted: weightedMonths(payments), note: sim.mode === 'even' && sim.months === P.termMonths ? `월 ${sim.monthly}만 원씩 36개월 기준` : `시뮬레이터에 넣은 납입 계획, 원금 ${principal.toLocaleString()}만 원 기준` }
  const armyMoney = { weighted: (300000 * armyMonths * (armyMonths + 1)) / 2, note: `월 30만 원씩 ${armyMonths}개월 기준` }
  const updated = view.top === 'youth' ? [policies.lastUpdated, youth.lastUpdated].sort().at(-1) : army.lastUpdated

  const screen = {
    'youth/calc': () => <Simulator state={sim} setState={setSim} onOpenBanks={() => go('youth', 'banks')} />,
    'youth/banks': () => <BankRates data={youth} pick={youthPick} setPick={setYouthPick} money={youthMoney} onUseRate={useYouthRate}
      footer={<p>공통 우대는 은행별 최대 우대 한도 안에 포함돼요.</p>} />,
    'army/banks': () => <BankRates data={army} months={armyMonths} pick={armyPick} setPick={setArmyPick} money={armyMoney} onUseRate={useArmyRate}
      intro={<ArmyIntro />} periodPicker={<ServicePicker months={armyMonths} onChange={setArmyMonths} />}
      footer={<>
        <p>{army.product.onlineActive} {army.product.onlineSocial} <a className="link" href={army.product.onlineSourceUrl} target="_blank" rel="noreferrer">병무청 안내</a></p>
        <p>국방부 안내에는 기초생활수급자 추가 우대가 기업은행과 국민은행 두 곳으로 적혀 있지만, 은행연합회 공시에는 더 많은 은행이 올라와 있어요. 가입할 은행에 꼭 확인하세요.</p>
      </>} />,
    'army/calc': () => <ArmyCalc months={armyMonths} setMonths={setArmyMonths} pick={armyPick} combo={combo} setCombo={setCombo} onOpenBanks={() => go('army', 'banks')} />,
  }[`${view.top}/${view.sub}`]

  return (
    <>
      <header className="bg-navy text-white">
        <div className="mx-auto max-w-6xl px-4 pb-5 pt-6 sm:pt-8">
          <h1 className="text-2xl font-extrabold sm:text-3xl">{menu.title}</h1>
          <p className="mt-2 text-sm text-white/80 sm:text-base">공식 자료 확인일 {updated}</p>
        </div>
      </header>
      <div className="sticky top-0 z-20 border-b border-line bg-white">
        <nav aria-label="상위 메뉴" className="mx-auto grid max-w-6xl grid-cols-2 border-b border-line px-4 sm:flex">
          {MENU.map((m) => (
            <button key={m.id} type="button" data-top={m.id} aria-current={view.top === m.id ? 'page' : undefined} onClick={() => go(m.id)}
              className={`min-h-13 border-b-3 px-3 text-lg font-bold sm:px-8 ${view.top === m.id ? 'border-brand text-brand' : 'border-transparent text-sub'}`}>{m.label}</button>
          ))}
        </nav>
        <nav aria-label={`${menu.label} 하위 메뉴`} className="mx-auto grid max-w-6xl grid-cols-2 gap-2 px-4 py-2 sm:flex">
          {menu.tabs.map((t) => (
            <button key={t.id} type="button" aria-current={view.sub === t.id ? 'page' : undefined} onClick={() => go(menu.id, t.id)}
              className={`min-h-11 rounded-xl px-2 leading-tight sm:px-5 ${view.sub === t.id ? 'bg-tint font-bold text-brand' : 'text-sub'}`}>{t.label}</button>
          ))}
        </nav>
      </div>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">{screen()}</main>
      <footer className="border-t border-line bg-white">
        <div className="mx-auto max-w-6xl space-y-2 px-4 py-8 text-sm leading-relaxed text-sub">
          <Disclaimer />
          <p>입력한 나이·소득 등은 어디에도 저장되거나 전송되지 않고, 지금 보고 있는 브라우저 안에서만 계산돼요.</p>
          <p>정부나 금융기관이 운영하는 공식 사이트가 아니에요. 가입 전에 공식 공고를 꼭 확인하세요. 서민금융콜센터 국번 없이 1397</p>
        </div>
      </footer>
    </>
  )
}
