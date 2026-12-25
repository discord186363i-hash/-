import { useState } from 'react'

export function Choice({ label, options, value, onChange, cols = 'grid-cols-2' }) {
  return (
    <fieldset>
      <legend className="mb-2 font-semibold">{label}</legend>
      <div className={`grid gap-2 ${cols}`}>
        {options.map((o) => (
          <button key={o.id} type="button" aria-pressed={value === o.id} onClick={() => onChange(o.id)}
            className={`min-h-12 rounded-xl border px-2 py-2 text-center leading-snug ${value === o.id ? 'border-brand bg-tint font-bold text-brand' : 'border-line bg-white text-ink'}`}>
            {o.label}
            {o.sub && <span className="mt-0.5 block text-sm font-normal text-sub">{o.sub}</span>}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

export function Select({ label, options, value, onChange }) {
  return (
    <label className="block">
      <span className="mb-1.5 block font-semibold">{label}</span>
      <select className="field" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => <option key={o.id} value={o.id} disabled={o.disabled}>{o.label}</option>)}
      </select>
    </label>
  )
}

/** 숫자 직접 입력. 입력 중에는 자유롭게 두고, 범위를 벗어난 값은 입력을 마칠 때 맞춤 */
export function NumberInput({ id, value, min, max, step, onChange, className = '', ...rest }) {
  const [draft, setDraft] = useState(null)
  const round = (n) => Number((Math.round(n / step) * step).toFixed(2))
  const edit = (text) => {
    setDraft(text)
    const n = Number(text)
    if (text !== '' && n >= min && n <= max) onChange(round(n))
  }
  const finish = () => {
    if (draft !== null && draft !== '' && !Number.isNaN(Number(draft))) onChange(round(Math.min(max, Math.max(min, Number(draft)))))
    setDraft(null)
  }
  return (
    <input id={id} type="number" inputMode={step < 1 ? 'decimal' : 'numeric'} min={min} max={max} step={step} value={draft ?? value}
      onChange={(e) => edit(e.target.value)} onBlur={finish} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      className={`num ${className}`} {...rest} />
  )
}

export function SliderField({ id, label, unit, value, min, max, step, sliderStep = step, onChange, hint }) {
  const fill = max > min ? ((value - min) / (max - min)) * 100 : 100
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="font-semibold">{label}</label>
        <span className="flex items-center gap-1.5">
          <NumberInput id={id} value={value} min={min} max={max} step={step} onChange={onChange}
            className="h-11 w-20 rounded-xl border border-line px-2 text-right text-lg font-bold" />
          <span className="w-8 text-sub">{unit}</span>
        </span>
      </div>
      <input type="range" aria-label={`${label} 조절`} aria-valuetext={`${value}${unit}`} min={min} max={max} step={sliderStep} value={value}
        onChange={(e) => onChange(Number(e.target.value))} className="range mt-1" style={{ '--fill': `${fill}%` }} />
      <div className="num flex justify-between text-sm text-sub"><span>{min}{unit}</span><span>{max}{unit}</span></div>
      {hint && <p className="mt-1.5 text-sm text-sub">{hint}</p>}
    </div>
  )
}

/** 여러 개 고르는 체크 버튼 모음 */
export function CheckGrid({ label, options, selected, onToggle, cols = 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3' }) {
  return (
    <fieldset>
      <legend className="mb-2 font-semibold">{label}</legend>
      <div className={`grid gap-2 ${cols}`}>
        {options.map((o) => (
          <label key={o.id} className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 leading-snug ${selected.has(o.id) ? 'border-brand bg-tint' : 'border-line bg-white'}`}>
            <input type="checkbox" className="size-5 shrink-0 accent-brand" checked={selected.has(o.id)} onChange={() => onToggle(o.id)} />
            <span>{o.label}{o.hint && <span className="block text-sm text-sub">{o.hint}</span>}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export const toggled = (set, id) => {
  const next = new Set(set)
  if (!next.delete(id)) next.add(id)
  return next
}

/** 제목을 누르면 펼쳐지는 카드 */
export function FoldCard({ title, sub, children }) {
  return (
    <details className="card group">
      <summary className="flex min-h-11 list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
        <span>
          <span className="h2 block">{title}</span>
          {sub && <span className="mt-1 block text-sub">{sub}</span>}
        </span>
        <span aria-hidden="true" className="text-2xl text-sub transition-transform group-open:rotate-45">+</span>
      </summary>
      {children}
    </details>
  )
}
