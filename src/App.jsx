import { useState } from 'react'
import Simulator from './components/Simulator.jsx'
import Catalog from './components/Catalog.jsx'
import policies from './data/policies.json'
import savings from './data/savings.json'

const TABS = [
  { id: 'calc', label: '만기 계산기' },
  { id: 'list', label: '청년 적금 총정리' },
]

export default function App() {
  const [tab, setTab] = useState(() => (window.location.hash === '#list' ? 'list' : 'calc'))
  const go = (id) => {
    setTab(id)
    window.history.replaceState(null, '', `#${id}`)
    window.scrollTo(0, 0)
  }
  const onKey = (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    const next = tab === 'calc' ? 'list' : 'calc'
    go(next)
    document.getElementById(`tab-${next}`).focus()
  }
  const updated = [policies.lastUpdated, savings.lastUpdated].sort().at(-1)

  return (
    <>
      <header className="bg-navy text-white">
        <div className="mx-auto max-w-6xl px-4 pb-5 pt-6 sm:pt-8">
          <h1 className="text-2xl font-extrabold sm:text-3xl">청년미래적금, 3년 뒤 얼마 받을까?</h1>
          <p className="mt-2 text-sm text-white/80 sm:text-base">2027년 개편 내용까지 반영했어요. 정보 확인일 {updated}</p>
        </div>
      </header>
      <nav className="sticky top-0 z-20 border-b border-line bg-white">
        <div role="tablist" aria-label="메뉴" className="mx-auto flex max-w-6xl px-4" onKeyDown={onKey}>
          {TABS.map((t) => (
            <button key={t.id} id={`tab-${t.id}`} role="tab" aria-selected={tab === t.id} aria-controls="panel" tabIndex={tab === t.id ? 0 : -1} onClick={() => go(t.id)}
              className={`min-h-13 flex-1 border-b-3 px-3 font-bold sm:flex-none sm:px-6 ${tab === t.id ? 'border-brand text-brand' : 'border-transparent text-sub'}`}>
              {t.label}
            </button>
          ))}
        </div>
      </nav>
      <main id="panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
        {tab === 'calc' ? <Simulator /> : <Catalog />}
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

export function Disclaimer() {
  return <p>본 계산기는 참고용 시뮬레이션이며, 실제 만기 수령액은 은행별 우대금리·실제 납입일·정부기여금 지급 시차·심사 결과에 따라 달라질 수 있습니다.</p>
}
