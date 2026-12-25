// 계산식 + 데이터 파일 검증.  실행: npm run verify
import { readFileSync } from 'node:fs'
import { simulate, timeline, depositMonths, taxedInterest } from '../src/lib/calc.js'
import { checkEligibility } from '../src/lib/eligibility.js'

const load = (f) => JSON.parse(readFileSync(new URL(`../src/data/${f}`, import.meta.url), 'utf8'))
const policies = load('policies.json')
const savings = load('savings.json')
const P = policies.product
let failed = 0
const check = (ok, msg) => { if (!ok) failed++; console.log(`${ok ? '  통과' : '✗ 실패'}  ${msg}`) }
const run = (o) => simulate({ monthly: 500000, months: 36, term: P.termMonths, baseRate: P.baseRate, taxRate: P.generalTaxRate, ...o })

console.log('\n[1] 금융위 공식 예시와 비교 (허용 오차: 1만 원, 0.1%p)')
const ex = policies.officialExamples
for (const c of ex.cases) {
  const r = run({ monthly: ex.monthly, months: ex.months, rate: c.rate, matchRate: c.matchRate })
  const man = r.total / 10000
  check(
    Math.abs(man - c.totalManwon) <= 1 && Math.abs(r.interest / 10000 - c.interestManwon) <= 1 && Math.abs(r.equivalentRate - c.equivalentRate) <= 0.1,
    `${c.name} ${c.rate}%: 계산 ${man.toFixed(1)}만 / 공식 ${c.totalManwon}만, 환산 ${r.equivalentRate.toFixed(2)}% / 공식 ${c.equivalentRate}%`,
  )
}

console.log('\n[2] 일반 과세(15.4%) 환산 수익률 역검산')
for (const months of [1, 12, 36]) for (const matchRate of [0, 6, 15, 25]) {
  const r = run({ months, rate: 7, matchRate })
  const back = taxedInterest({ monthly: 500000, dm: depositMonths(months, 36), rate: r.equivalentRate, taxRate: P.generalTaxRate })
  check(Math.abs(back - (r.total - r.principal)) < 1, `${months}개월·기여금 ${matchRate}%: 연 ${r.equivalentRate.toFixed(2)}% 과세 적금의 세후 이자 = ${Math.round(back).toLocaleString()}원`)
}

console.log('\n[3] 월별 그래프의 마지막 값 = 최종 수령액')
for (const months of [1, 20, 36]) {
  const o = { monthly: 330000, months, rate: 6.3, matchRate: 25, term: 36, baseRate: P.baseRate }
  check(Math.abs(timeline(o).at(-1).total - simulate({ ...o, taxRate: 0.154 }).total) < 1, `${months}개월 납입`)
}

console.log('\n[4] 조건 체크')
const base = { age: 28, military: 0, job: 'other', region: 'metro', income: 'b', sales: 'a', household: 'a', newHire: false, financialTax: false }
for (const [name, ans, y26, y27] of [
  ['일반 직장인', {}, 'general', 'general'],
  ['총급여 7천만', { income: 'c' }, 'taxonly', 'general'],
  ['총급여 7,500만 초과', { income: 'd' }, null, 'general'],
  ['수도권 중소기업, 3,600만 이하', { job: 'sme', income: 'a' }, 'preferred', 'preferred'],
  ['수도권 중소기업, 5천만 (기존 재직)', { job: 'sme' }, 'general', 'general'],
  ['수도권 중소기업, 5천만 (신규)', { job: 'sme', newHire: true, household: 'b' }, 'preferred', 'preferred'],
  ['지방 중소기업', { job: 'sme', region: 'local', income: 'a' }, 'preferred', 'local'],
  ['소상공인 매출 1억 이하', { job: 'owner' }, 'preferred', 'preferred'],
  ['소상공인 매출 3억 이하', { job: 'owner', sales: 'b' }, 'general', 'general'],
  ['35세, 병역 2년', { age: 35, military: 2 }, 'general', 'general'],
  ['35세, 병역 없음', { age: 35 }, null, null],
  ['41세, 병역 7년(6년만 인정)', { age: 41, military: 7 }, null, null],
  ['금융소득종합과세', { financialTax: true }, null, null],
]) {
  const t = ['2026', '2027'].map((b) => checkEligibility({ ...base, ...ans }, b, policies.eligibility).type)
  check(t[0] === y26 && t[1] === y27, `${name}: 2026 ${t[0]}, 2027 ${t[1]}`)
}

console.log('\n[5] 데이터 파일 형식')
const date = /^\d{4}-\d{2}-\d{2}$/
const bad = []
const url = (u) => typeof u === 'string' && u.startsWith('https://')
for (const s of savings.items) {
  for (const k of ['id', 'name', 'region', 'summary', 'schedule', 'eligibility', 'limit', 'term', 'benefit', 'note']) if (!s[k]) bad.push(`${s.name}: ${k} 비어 있음`)
  if (!savings.statuses.includes(s.status)) bad.push(`${s.name}: 상태값 "${s.status}"`)
  if (!s.targets?.length || s.targets.some((t) => !savings.targets.includes(t))) bad.push(`${s.name}: 대상 값`)
  if (typeof s.govSupport !== 'boolean') bad.push(`${s.name}: govSupport`)
  if (!['공식 원문 확인', '일부 확인 필요'].includes(s.verification)) bad.push(`${s.name}: verification`)
  if (!url(s.sourceUrl) || !url(s.applyUrl)) bad.push(`${s.name}: 링크`)
  if (!date.test(s.lastUpdated)) bad.push(`${s.name}: lastUpdated`)
}
if (new Set(savings.items.map((s) => s.id)).size !== savings.items.length) bad.push('id 중복')
for (const [n, o] of [...Object.entries(policies.bases), ['eligibility', policies.eligibility], ['officialExamples', ex], ['leapSwitch', policies.leapSwitch], ...policies.schedule.map((s) => [s.label, s])])
  if (!url(o.sourceUrl) || !date.test(o.lastUpdated)) bad.push(`policies ${n}: 링크/기준일`)
bad.forEach((b) => console.log('   ', b))
check(bad.length === 0, `상품 ${savings.items.length}개, 필수 항목·링크·기준일`)

console.log(failed ? `\n${failed}개 실패\n` : '\n모든 검증 통과\n')
process.exit(failed ? 1 : 0)
