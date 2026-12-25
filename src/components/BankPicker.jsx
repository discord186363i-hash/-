import { useId, useRef, useState } from 'react'
import { ProductTag } from './BankPanel.jsx'

const QUICK = { all: ['youth:kb', 'youth:shinhan', 'youth:woori', 'youth:kakao', 'army:kb', 'army:shinhan', 'army:hana', 'army:epost'], youth: ['kb', 'shinhan', 'hana', 'woori', 'nh', 'ibk', 'epost', 'kakao'], army: ['kb', 'shinhan', 'hana', 'woori', 'nh', 'ibk', 'epost', 'im'] }
const plain = (s) => s.toLowerCase().replace(/\s/g, '')

/** 검색되는 은행 목록 + 빠른 선택 칩 */
export default function BankPicker({ entries, filter, value, onPick }) {
  const [text, setText] = useState(null) // null이면 고른 은행 이름을 보여 줌
  const [open, setOpen] = useState(false)
  const [at, setAt] = useState(0)
  const id = useId()
  const box = useRef(null)
  const name = (e) => `${e.bank.name} (${e.tag})`
  const found = text ? entries.filter((e) => plain(`${e.bank.name} ${e.tag} ${e.product === 'army' ? '장병내일준비적금' : '청년미래적금'}`).includes(plain(text))) : entries
  const pick = (e) => { onPick(e.key); setText(null); setOpen(false); box.current?.blur() }
  const show = () => { setOpen(true); setText(''); setAt(0) }
  const move = (step) => {
    const next = Math.min(found.length - 1, Math.max(0, at + step))
    setAt(next)
    document.getElementById(`${id}-${next}`)?.scrollIntoView({ block: 'nearest' })
  }
  const onKey = (e) => {
    if (e.key === 'Escape') { setText(null); setOpen(false) }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (open) move(e.key === 'ArrowDown' ? 1 : -1); else show() }
    if (e.key === 'Enter' && open && found[at]) { e.preventDefault(); pick(found[at]) }
  }
  const chips = QUICK[filter].map((k) => entries.find((e) => e.key === (filter === 'all' ? k : `${filter}:${k}`))).filter(Boolean)

  return (
    <div className="card space-y-4">
      <div className="relative">
        <label htmlFor={id} className="mb-1.5 block font-semibold">은행 검색</label>
        <input ref={box} id={id} type="text" role="combobox" autoComplete="off" aria-expanded={open} aria-controls={`${id}-list`} aria-activedescendant={open && found[at] ? `${id}-${at}` : undefined}
          className="field pr-10" placeholder="은행 이름이나 적금 이름을 입력하세요" value={text ?? (value ? name(value) : '')}
          onFocus={show} onChange={(e) => { setText(e.target.value); setAt(0); setOpen(true) }} onKeyDown={onKey} onBlur={() => { setText(null); setOpen(false) }} />
        <span aria-hidden="true" className="pointer-events-none absolute bottom-3 right-4 text-sub">▾</span>
        {open && (
          <ul id={`${id}-list`} role="listbox" aria-label="은행 목록" className="absolute inset-x-0 top-full z-10 mt-1 max-h-80 overflow-y-auto rounded-xl border border-line bg-white py-1 shadow-lg">
            {found.map((e, i) => (
              <li key={e.key} id={`${id}-${i}`} role="option" aria-selected={value?.key === e.key} onMouseDown={(ev) => ev.preventDefault()} onClick={() => pick(e)} onMouseMove={() => setAt(i)}
                className={`flex min-h-12 cursor-pointer items-center gap-2 px-3 ${i === at ? 'bg-tint' : ''}`}><ProductTag entry={e} /><span className={value?.key === e.key ? 'font-bold' : ''}>{e.bank.name}</span>{e.bank.status !== '공시됨' && <span className="text-sm text-sub">{e.bank.status}</span>}</li>
            ))}
            {!found.length && <li className="px-3 py-3 text-sub">찾는 은행이 없어요. 다른 이름으로 검색해 보세요.</li>}
          </ul>
        )}
      </div>
      <div>
        <p className="mb-2 font-semibold">빠른 선택</p>
        <div className="flex flex-wrap gap-2">
          {chips.map((e) => (
            <button key={e.key} type="button" aria-pressed={value?.key === e.key} onClick={() => pick(e)}
              className={`min-h-11 rounded-full border py-1 pl-2 pr-4 ${value?.key === e.key ? 'border-brand bg-tint font-bold' : 'border-line bg-white'}`}><ProductTag entry={e} />{e.bank.name}</button>
          ))}
        </div>
      </div>
    </div>
  )
}
