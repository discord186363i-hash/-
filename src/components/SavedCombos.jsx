import { useState, useSyncExternalStore } from 'react'
import { compareCombos, MAX_COMBOS } from '../lib/savedCombos.js'
import { pct2, won } from '../lib/format.js'
import { Select } from './controls.jsx'

const signed = (v) => `${v > 0 ? '+' : v < 0 ? '-' : '±'}${Math.abs(v).toLocaleString('ko-KR')}원`
const parts = (c) => c.banks.map((b) => `${b.name} ${b.amount}만 원(${pct2(b.rate)})`).join(' + ')
const small = 'min-h-11 rounded-xl border border-line bg-white px-3 text-sm font-semibold'

// 넓은 화면은 표, 좁은 화면은 카드. 버튼과 입력칸이 두 번 생기지 않게 하나만 그림
const wide = window.matchMedia('(min-width: 1024px)')
const useWide = () => useSyncExternalStore((fn) => { wide.addEventListener('change', fn); return () => wide.removeEventListener('change', fn) }, () => wide.matches)

/** 저장 버튼. 5개가 차 있으면 덮어쓸 조합을 고르게 함 */
export function SaveCombo({ list, defaultName, editing, onAdd, onReplace }) {
  const [name, setName] = useState(null)
  const [full, setFull] = useState(false)
  const [done, setDone] = useState(null)
  const label = (name ?? defaultName).trim() || defaultName
  const finish = (text) => { setName(null); setFull(false); setDone(text) }
  return (
    <div className="rounded-xl bg-white/10 p-4">
      <label htmlFor="combo-name" className="font-semibold">조합 이름</label>
      <input id="combo-name" className="field mt-1.5 text-ink" maxLength={30} value={name ?? defaultName} onChange={(e) => { setName(e.target.value); setDone(null) }} />
      {editing && <button type="button" onClick={() => { onReplace(editing.id, name === null ? editing.name : label); finish(`‘${editing.name}’에 수정한 내용을 저장했어요.`) }} className="mt-3 min-h-12 w-full rounded-xl bg-white px-3 font-bold text-navy">‘{editing.name}’에 수정한 내용 저장</button>}
      <button type="button" onClick={() => { if (list.length >= MAX_COMBOS) { setFull(true); setDone(null) } else { onAdd(label); finish(`‘${label}’ 조합을 저장했어요. 아래 비교함에서 볼 수 있어요.`) } }}
        className={`mt-3 min-h-12 w-full rounded-xl px-3 font-bold ${editing ? 'border border-white/50' : 'bg-white text-navy'}`}>{editing ? '새 조합으로 저장하기' : '현재 조합 저장하기'} ({list.length}/{MAX_COMBOS})</button>
      {full && list.length >= MAX_COMBOS && (
        <div role="alert" className="mt-3 rounded-xl bg-[#fff3e6] p-4 text-ink">
          <p className="font-semibold">최대 5개까지 저장할 수 있습니다. 기존 조합을 삭제하거나 선택해 덮어씌워 주세요.</p>
          <div className="mt-3 space-y-2">
            {list.map((c) => <button key={c.id} type="button" onClick={() => { onReplace(c.id, label); finish(`‘${c.name}’ 자리에 ‘${label}’ 조합을 저장했어요.`) }} className="min-h-12 w-full rounded-xl border border-line bg-white px-3 py-2 text-left"><strong>{c.name}</strong>에 덮어쓰기 <span className="num block text-sm text-sub">{won(c.total)}</span></button>)}
            <button type="button" onClick={() => setFull(false)} className="min-h-11 w-full text-brand underline underline-offset-4">취소</button>
          </div>
        </div>
      )}
      <p role="status" className="mt-2 text-sm text-white/80">{done ?? '이 기기의 브라우저에만 저장되고, 외부 서버로 보내지 않아요.'}</p>
    </div>
  )
}

export default function SavedCombos({ list, baseId, setBaseId, stored, onLoad, onRename, onRemove, onClear }) {
  const [renaming, setRenaming] = useState(null)
  const [asking, setAsking] = useState(false)
  const isWide = useWide()
  const { base, rows, mixedMonths, maxGain } = compareCombos(list, baseId)

  if (!list.length) return (
    <section className="card">
      <p className="font-semibold">아직 저장한 조합이 없어요.</p>
      <p className="mt-1 text-sub">위에서 두 은행을 정하고 ‘현재 조합 저장하기’를 누르면, 여기에서 5개까지 나란히 비교할 수 있어요. 저장한 내용은 이 기기의 브라우저에만 남아요.</p>
    </section>
  )

  const actions = (c) => (renaming?.id === c.id
    ? <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); onRename(c.id, renaming.name); setRenaming(null) }}>
        <input autoFocus aria-label="새 조합 이름" maxLength={30} className="h-11 min-w-0 flex-1 rounded-xl border border-line px-3" value={renaming.name} onChange={(e) => setRenaming({ ...renaming, name: e.target.value })} />
        <button type="submit" className={`${small} border-brand text-brand`}>저장</button><button type="button" onClick={() => setRenaming(null)} className={small}>취소</button>
      </form>
    : <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => onLoad(c)} className={`${small} border-brand text-brand`}>불러오기(수정)</button>
        <button type="button" onClick={() => setRenaming({ id: c.id, name: c.name })} className={small}>이름 변경</button>
        <button type="button" disabled={c.isBase} onClick={() => setBaseId(c.id)} className={`${small} disabled:text-sub`}>{c.isBase ? '현재 기준' : '기준으로 지정'}</button>
        <button type="button" onClick={() => onRemove(c.id)} className={`${small} text-[#a02525]`}>삭제</button>
      </div>)
  const title = (c) => <><span className="mr-2 inline-block rounded-md bg-navy px-2 py-0.5 text-sm font-bold text-white">{c.rank}위</span><strong className="text-lg">{c.name}</strong>{c.isBase && <span className="ml-2 inline-block rounded-md bg-tint px-2 py-0.5 text-sm font-bold text-brand">기준</span>}</>

  return (
    <div className="space-y-5">
      <section className="card space-y-5">
        {!stored && <p role="alert" className="rounded-xl bg-[#fff3e6] p-4">이 브라우저에서는 저장이 막혀 있어요. 창을 닫으면 조합이 사라져요.</p>}
        <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[1fr_auto]">
          <Select label="비교 기준 조합" value={baseId && list.some((c) => c.id === baseId) ? baseId : ''} onChange={(v) => setBaseId(v || null)} options={[{ id: '', label: '자동: 수령액 1위 조합' }, ...list.map((c) => ({ id: c.id, label: c.name }))]} />
          {asking
            ? <div className="flex gap-2"><button type="button" onClick={() => { onClear(); setAsking(false) }} className={`${small} h-12 border-[#a02525] text-[#a02525]`}>모두 지우기</button><button type="button" onClick={() => setAsking(false)} className={`${small} h-12`}>취소</button></div>
            : <button type="button" onClick={() => setAsking(true)} className={`${small} h-12`}>전체 초기화</button>}
        </div>
        {mixedMonths && <p className="rounded-xl bg-[#fff3e6] p-4 font-semibold">기간이 다른 조합이 포함되어 있습니다 — 공정 비교를 위해 기간을 맞춰 보세요</p>}

        <figure>
          <figcaption className="font-semibold">가장 적은 조합보다 얼마나 더 받나요?</figcaption>
          <ul className="num mt-3 space-y-3">
            {rows.map((c) => (
              <li key={c.id}>
                <div className="flex justify-between gap-3"><span>{c.name}</span><strong>{c.gain ? `+${c.gain.toLocaleString('ko-KR')}원` : '가장 적음'}</strong></div>
                <div className="mt-1 h-4 rounded-r-sm bg-bg"><div className="h-4 rounded-r-sm" style={{ width: `${maxGain ? (c.gain / maxGain) * 100 : 0}%`, background: c.isBase ? 'var(--color-principal)' : '#8d9bb3' }} /></div>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-sm text-sub">파란 막대가 기준 조합이에요.</p>
        </figure>
      </section>

      {isWide ? <section className="card overflow-x-auto">
        <table className="num w-full text-right">
          <caption className="sr-only">저장한 조합 비교표</caption>
          <thead><tr className="border-b border-line text-sm text-sub">{['조합', '기간', '평균 금리', '총 수령액', '은행 이자', '기준 대비', '최저 대비'].map((h, i) => <th key={h} className={`px-2 py-2 ${i ? '' : 'pl-0 text-left'}`}>{h}</th>)}</tr></thead>
          <tbody>{rows.map((c) => (
            <tr key={c.id} className="border-b border-line align-top last:border-0">
              <th className="py-4 pr-2 text-left font-normal">{title(c)}<span className="mt-1 block">{parts(c)}</span><span className="mb-3 mt-1 block text-sm text-sub">{c.conditions.join(', ')}</span>{actions(c)}</th>
              <td className="whitespace-nowrap px-2 py-4">{c.months}개월</td><td className="whitespace-nowrap px-2 py-4">연 {pct2(c.averageRate)}</td>
              <td className="whitespace-nowrap px-2 py-4 text-lg font-bold">{won(c.total)}</td><td className="whitespace-nowrap px-2 py-4">{won(c.interest)}</td>
              <td className="whitespace-nowrap px-2 py-4 font-bold">{c.isBase ? '기준' : signed(c.diff)}</td><td className="whitespace-nowrap px-2 py-4 font-bold">{signed(c.gain).replace('±', '+')}</td>
            </tr>
          ))}</tbody>
        </table>
      </section>

      : <ul className="space-y-3">
        {rows.map((c) => (
          <li key={c.id} className="card num">
            <p>{title(c)}</p>
            <p className="mt-2">{parts(c)}</p>
            <p className="mt-1 text-sm text-sub">{c.conditions.join(', ')}</p>
            <dl className="mt-3 space-y-1.5">
              {[['가입 기간', `${c.months}개월`], ['가중평균 금리', `연 ${pct2(c.averageRate)}`], ['총 예상 수령액', won(c.total), true], ['은행 이자', `${won(c.interest)}`], ['정부 매칭지원금', won(c.matching)], ['기준 조합 대비', c.isBase ? '기준 조합' : signed(c.diff), true], ['최저 조합 대비 추가 이익', signed(c.gain).replace('±', '+'), true]].map(([k, v, strong]) => (
                <div key={k} className="flex justify-between gap-3"><dt className="text-sub">{k}</dt><dd className={strong ? 'font-bold' : ''}>{v}</dd></div>
              ))}
            </dl>
            <div className="mt-4">{actions(c)}</div>
          </li>
        ))}
      </ul>}
      <p className="text-sm text-sub">저장한 금액은 저장할 때의 금리와 조건으로 계산한 값이에요. 불러오면 지금 데이터로 다시 계산해요. 최저 조합 대비 추가 이익에는 원금 차이도 들어 있어요. 저장 내용은 이 기기의 브라우저에만 있고 외부 서버로 보내지 않아요.</p>
    </div>
  )
}
