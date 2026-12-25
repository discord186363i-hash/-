import { useState } from 'react'
import savings from '../data/savings.json'
import { Select } from './controls.jsx'

const BADGE = {
  '상시 가입': ['●', 'bg-[#e2f5ee] text-[#07634a]'],
  '모집 예정': ['◆', 'bg-tint text-[#174a9c]'],
  '모집 마감': ['■', 'bg-[#e9edf3] text-[#45526a]'],
  '신규 종료': ['✕', 'bg-[#fbe9e7] text-[#96281b]'],
}
const Badge = ({ status }) => <span className={`inline-block whitespace-nowrap rounded-lg px-2.5 py-1 text-sm font-bold ${BADGE[status][1]}`}><span aria-hidden="true">{BADGE[status][0]} </span>{status}</span>
const opts = (all, list) => [{ id: '', label: all }, ...list.map((x) => ({ id: x, label: x }))]
const EMPTY = { q: '', target: '', status: '', gov: '' }

export default function Catalog() {
  const [f, setF] = useState(EMPTY)
  const set = (patch) => setF((p) => ({ ...p, ...patch }))
  const words = f.q.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const items = savings.items.filter((s) => {
    const text = [s.name, s.region, s.summary, s.eligibility, s.benefit, s.status, ...s.targets].join(' ').toLowerCase()
    const compact = text.replace(/\s/g, '')
    return words.every((w) => compact.includes(w)) && (!f.target || s.targets.includes(f.target)) && (!f.status || s.status === f.status) && (!f.gov || s.govSupport === (f.gov === 'y'))
  })

  return (
    <div className="space-y-5">
      <section className="card">
        <h2 className="h2">나에게 맞는 상품 찾기</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block"><span className="mb-1.5 block font-semibold">검색</span>
            <input type="search" className="field" placeholder="예: 서울, 청약, 군 복무" value={f.q} onChange={(e) => set({ q: e.target.value })} /></label>
          <Select label="대상" options={opts('전체', savings.targets)} value={f.target} onChange={(target) => set({ target })} />
          <Select label="상태" options={opts('전체', savings.statuses)} value={f.status} onChange={(status) => set({ status })} />
          <Select label="정부·지자체 지원금" options={[{ id: '', label: '전체' }, { id: 'y', label: '있음' }, { id: 'n', label: '없음' }]} value={f.gov} onChange={(gov) => set({ gov })} />
        </div>
      </section>
      <p aria-live="polite" className="font-semibold">상품 {items.length}개</p>

      {items.length === 0 ? (
        <div className="card text-center"><p>조건에 맞는 상품이 없어요.</p><button type="button" className="mt-3 min-h-11 rounded-xl bg-brand px-5 font-bold text-white" onClick={() => setF(EMPTY)}>조건 초기화</button></div>
      ) : <>
        <ul className="grid gap-5 md:grid-cols-2">{items.map((s) => <Card key={s.id} s={s} />)}</ul>
        <section className="card">
          <h2 className="h2">한눈에 비교</h2>
          <p className="mt-1 text-sm text-sub md:hidden">표를 옆으로 밀어서 볼 수 있어요.</p>
          <div className="mt-3 overflow-x-auto" tabIndex={0} role="region" aria-label="상품 비교표">
            <table className="w-full min-w-3xl text-left text-sm">
              <thead><tr className="border-b-2 border-line"><th className="py-3 pr-4">상품</th><th className="pr-4">상태</th><th className="pr-4">납입 한도</th><th className="pr-4">만기</th><th>혜택</th></tr></thead>
              <tbody>{items.map((s) => (
                <tr key={s.id} className="border-b border-line align-top">
                  <th scope="row" className="w-40 py-3 pr-4 font-bold">{s.name}<span className="block font-normal text-sub">{s.region}</span></th>
                  <td className="py-3 pr-4"><Badge status={s.status} /></td><td className="w-40 py-3 pr-4">{s.limit}</td><td className="w-32 py-3 pr-4">{s.term}</td><td className="py-3">{s.benefit}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </section>
      </>}
    </div>
  )
}

function Card({ s }) {
  const rows = [['모집', s.schedule], ['대상', s.eligibility], ['한도', s.limit], ['만기', s.term], ['혜택', s.benefit]]
  return (
    <li className="card flex flex-col">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-xl font-bold">{s.name} <span className="text-base font-normal text-sub">{s.region}</span></h3>
        <Badge status={s.status} />
      </div>
      <p className="mt-2 font-semibold">{s.summary}</p>
      <dl className="mt-4 space-y-2.5">{rows.map(([k, v]) => <div key={k} className="grid grid-cols-[3rem_1fr] gap-2"><dt className="text-sub">{k}</dt><dd>{v}</dd></div>)}</dl>
      <p className="mt-4 rounded-xl bg-bg p-3 text-sm">{s.note}</p>
      <div className="mt-auto pt-4">
        <div className="flex flex-wrap gap-x-5">
          <a className="link inline-flex min-h-11 items-center font-bold" href={s.applyUrl} target="_blank" rel="noreferrer">공식 신청·안내</a>
          {s.sourceUrl !== s.applyUrl && <a className="link inline-flex min-h-11 items-center" href={s.sourceUrl} target="_blank" rel="noreferrer">정보 출처</a>}
        </div>
        <p className="text-sm text-sub">마지막 확인 {s.lastUpdated} · {s.verification}</p>
      </div>
    </li>
  )
}
