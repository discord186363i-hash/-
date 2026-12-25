import { useState } from 'react'
import { bankDifficulty, bestRates, breakdown, needsCard } from '../lib/bankRates.js'
import { pct2, pp } from '../lib/format.js'
import { Choice } from './controls.jsx'
import { Badge } from './BankPanel.jsx'

const SORTS = [{ id: 'max', label: '최고 금리순' }, { id: 'mine', label: '내 예상 금리순' }, { id: 'nocard', label: '카드 실적 없는 곳 우선' }, { id: 'name', label: '이름순' }]
const Td = ({ children, strong }) => <td className={`whitespace-nowrap border-b border-line px-2 py-3 ${strong ? 'font-bold' : ''}`}>{children}</td>

/** 한 적금의 전체 은행 비교표. checkedOf(bank) = 체크된 조건 */
export default function CompareTable({ title, banks, ctx, checkedOf, onPick }) {
  const [sort, setSort] = useState('max')
  const rows = banks.filter((b) => b.status === '공시됨').map((bank) => (
    { bank, mine: breakdown(bank, checkedOf(bank), ctx), best: bestRates(bank, ctx), withClosed: bestRates(bank, { ...ctx, joined: true }).all.rate, cardFree: !bank.conditions.some(needsCard) }))
  const byName = (a, b) => a.bank.name.localeCompare(b.bank.name, 'ko')
  const order = {
    max: (a, b) => b.best.general.rate - a.best.general.rate || b.mine.rate - a.mine.rate,
    mine: (a, b) => b.mine.rate - a.mine.rate || b.best.general.rate - a.best.general.rate,
    nocard: (a, b) => b.cardFree - a.cardFree || b.best.noCard.rate - a.best.noCard.rate,
    name: byName,
  }[sort]
  const sorted = [...rows].sort((a, b) => order(a, b) || byName(a, b))
  return (
    <div className="mt-5">
      <h3 className="font-bold">{title}</h3>
      <div className="mt-3"><Choice label="정렬" value={sort} onChange={setSort} options={SORTS} cols="grid-cols-2 md:grid-cols-4" /></div>
      <div className="-mx-5 mt-3 overflow-x-auto px-5 sm:mx-0 sm:px-0" tabIndex={0} role="region" aria-label={title}>
        <table className="num w-full min-w-[46rem] border-separate border-spacing-0 text-right">
            <thead><tr className="text-sm text-sub">
              {['은행명', '기본금리', '일반 최대 우대', '일반 최고금리', '특별·이벤트 포함 최고', '내 예상 금리', '난이도'].map((h, i) =>
                <th key={h} className={`border-b border-line px-2 py-2 font-semibold ${i ? '' : 'sticky left-0 z-10 bg-white pl-0 text-left'}`}>{h}</th>)}
            </tr></thead>
            <tbody>
              {sorted.map(({ bank, mine, best, withClosed, cardFree }) => (
                <tr key={bank.id}>
                  <th className="sticky left-0 z-10 border-b border-line bg-white pr-2 text-left font-semibold">
                    <button type="button" onClick={() => onPick(bank)} className="min-h-12 text-left text-brand underline underline-offset-4">{bank.name}</button>
                    {sort === 'nocard' && <span className="block pb-2 text-sm font-normal text-sub">{cardFree ? '카드 조건 없음' : `카드 없이 최고 ${pct2(best.noCard.rate)}`}</span>}
                  </th>
                  <Td>{pct2(mine.base)}</Td>
                  <Td>+{pp(best.general.bonus)}</Td>
                  <Td strong>{pct2(best.general.rate)}</Td>
                  <Td>{withClosed > best.general.rate ? pct2(withClosed) : '-'}{withClosed > best.all.rate && <span className="block text-sm text-sub">{best.all.rate > best.general.rate ? `지금은 ${pct2(best.all.rate)}` : '새 가입 불가'}</span>}</Td>
                  <Td strong><span className="text-brand">{pct2(mine.rate)}</span></Td>
                  <Td><Badge level={bankDifficulty(bank)} /></Td>
                </tr>
              ))}
              {banks.filter((b) => b.status !== '공시됨').map((b) => (
                <tr key={b.id}><th className="sticky left-0 z-10 border-b border-line bg-white py-3 pr-2 text-left font-semibold">{b.name}</th><td colSpan={6} className="border-b border-line px-2 text-left text-sub">{b.status} · 금리는 공식 공시 확인 필요</td></tr>
              ))}
            </tbody>
        </table>
      </div>
    </div>
  )
}
