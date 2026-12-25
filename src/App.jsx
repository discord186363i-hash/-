import { useState } from 'react'
import Simulator from './components/Simulator.jsx'
import YouthBanks from './components/YouthBanks.jsx'
import Military from './components/Military.jsx'
import Disclaimer from './components/Disclaimer.jsx'
import policies from './data/policies.json'
import youth from './data/banksYouthFuture.json'
import military from './data/banksMilitary.json'

const TABS = [
  { id: 'calc', label: '만기 계산기', title: '청년미래적금, 3년 뒤 얼마 받을까?', updated: policies.lastUpdated },
  { id: 'banks', label: '은행별 금리', title: '청년미래적금, 어느 은행이 유리할까?', updated: youth.lastUpdated },
  { id: 'army', label: '군적금', title: '군적금, 두 은행을 어떻게 고를까?', updated: military.lastUpdated },
]
const P = policies.product

export default function App() {
  const [tab, setTab] = useState(() => TABS.find((t) => `#${t.id}` === window.location.hash)?.id ?? 'calc')
  // 탭을 오가도 계산기 입력이 남아 있도록 여기에서 보관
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
  const go = (id) => {
    setTab(id)
    window.history.replaceState(null, '', `#${id}`)
    window.scrollTo(0, 0)
  }
  const onKey = (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (!step) return
    const next = TABS[(TABS.findIndex((t) => t.id === tab) + step + TABS.length) % TABS.length].id
    go(next)
    document.getElementById(`tab-${next}`).focus()
  }
  const useRate = (rate, bank) => {
    setSim((s) => ({ ...s, rate, rateFrom: bank }))
    go('calc')
  }
  const current = TABS.find((t) => t.id === tab)
  const panel = (id) => ({ id: `panel-${id}`, role: 'tabpanel', 'aria-labelledby': `tab-${id}`, hidden: tab !== id })

  return (
    <>
      <header className="bg-navy text-white">
        <div className="mx-auto max-w-6xl px-4 pb-5 pt-6 sm:pt-8">
          <h1 className="text-2xl font-extrabold sm:text-3xl">{current.title}</h1>
          <p className="mt-2 text-sm text-white/80 sm:text-base">공식 자료 확인일 {current.updated}</p>
        </div>
      </header>
      <nav className="sticky top-0 z-20 border-b border-line bg-white">
        <div role="tablist" aria-label="메뉴" className="mx-auto flex max-w-6xl px-2 sm:px-4" onKeyDown={onKey}>
          {TABS.map((t) => (
            <button key={t.id} id={`tab-${t.id}`} role="tab" aria-selected={tab === t.id} aria-controls={`panel-${t.id}`} tabIndex={tab === t.id ? 0 : -1} onClick={() => go(t.id)}
              className={`min-h-13 flex-1 border-b-3 px-2 font-bold sm:flex-none sm:px-6 ${tab === t.id ? 'border-brand text-brand' : 'border-transparent text-sub'}`}>
              {t.label}
            </button>
          ))}
        </div>
      </nav>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
        <div {...panel('calc')}>{tab === 'calc' && <Simulator state={sim} setState={setSim} onOpenBanks={() => go('banks')} />}</div>
        <div {...panel('banks')}><YouthBanks onUseRate={useRate} /></div>
        <div {...panel('army')}><Military /></div>
      </main>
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
