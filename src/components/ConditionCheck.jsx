import { useState } from 'react'
import policies from '../data/policies.json'
import { checkEligibility } from '../lib/eligibility.js'
import { Choice, NumberInput, Select } from './controls.jsx'

const rules = policies.eligibility
const LEVEL = { likely: '해당 가능성이 높아요', check: '추가 확인이 필요해요', no: '가입이 어려울 수 있어요' }

export default function ConditionCheck({ basis, onApply }) {
  const [a, setA] = useState({ age: 27, military: 0, job: 'sme', region: 'metro', newHire: false, income: 'a', sales: 'a', household: 'a', financialTax: false })
  const [applied, setApplied] = useState(false)
  const set = (patch) => { setA((p) => ({ ...p, ...patch })); setApplied(false) }
  const r = checkEligibility(a, basis, rules)
  const type = policies.bases[basis].types.find((t) => t.id === r.type)

  return (
    <details className="card group">
      <summary className="flex min-h-11 list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
        <span>
          <span className="h2 block">어떤 유형인지 모르겠다면</span>
          <span className="mt-1 block text-sub">나이·직장·소득을 고르면 맞는 유형을 찾아 드려요.</span>
        </span>
        <span aria-hidden="true" className="text-2xl text-sub transition-transform group-open:rotate-45">+</span>
      </summary>
      <div className="mt-5 grid gap-5 md:grid-cols-2">
        <div className="grid grid-cols-2 gap-3">
          <label className="block"><span className="mb-1.5 block font-semibold">만 나이</span>
            <NumberInput value={a.age} min={15} max={50} step={1} onChange={(age) => set({ age })} className="field" /></label>
          <label className="block"><span className="mb-1.5 block font-semibold">병역기간(년)</span>
            <NumberInput value={a.military} min={0} max={10} step={0.5} onChange={(military) => set({ military })} className="field" /></label>
        </div>
        <Choice label="하는 일" cols="grid-cols-3" value={a.job} onChange={(job) => set({ job })}
          options={[{ id: 'sme', label: '중소기업' }, { id: 'other', label: '그 외·무직' }, { id: 'owner', label: '소상공인' }]} />
        {a.job === 'sme' && <>
          <Choice label="근무지" value={a.region} onChange={(region) => set({ region })} options={[{ id: 'metro', label: '수도권' }, { id: 'local', label: '비수도권' }]} />
          <Choice label="중소기업 신규 취업자인가요?" value={a.newHire ? 'y' : 'n'} onChange={(v) => set({ newHire: v === 'y' })} options={[{ id: 'n', label: '아니요' }, { id: 'y', label: '네' }]} />
        </>}
        {a.job === 'owner'
          ? <Select label="연매출 (사업장 합산)" options={rules.salesBands} value={a.sales} onChange={(sales) => set({ sales })} />
          : <Select label="작년 소득" options={rules.incomeBands} value={a.income} onChange={(income) => set({ income })} />}
        <Select label="가구 소득" options={rules.householdBands} value={a.household} onChange={(household) => set({ household })} />
        <label className="flex min-h-11 items-center gap-3 md:col-span-2">
          <input type="checkbox" className="size-5 shrink-0 accent-brand" checked={a.financialTax} onChange={(e) => set({ financialTax: e.target.checked })} />
          최근 3년 안에 금융소득종합과세 대상이었어요
        </label>
      </div>
      <div className="mt-5 rounded-xl bg-tint p-4" aria-live="polite">
        <p className="text-sm text-sub">{policies.bases[basis].label}</p>
        <p className="mt-1 text-lg font-bold">{type ? `${type.name} (기여금 ${type.matchRate}%)` : '해당 유형 없음'} · {LEVEL[r.level]}</p>
        <ul className="mt-2 space-y-1">{r.reasons.map((x) => <li key={x}>{x}</li>)}</ul>
        {type && <button type="button" onClick={() => { onApply(type.id); setApplied(true) }} className="mt-3 min-h-11 rounded-xl bg-brand px-4 font-bold text-white">{applied ? '적용했어요' : '이 유형으로 계산하기'}</button>}
        <p className="mt-3 text-sm text-sub">간단한 안내일 뿐이며, 최종 판정은 서민금융진흥원 심사로 결정돼요.</p>
      </div>
    </details>
  )
}
