// 계산식 + 데이터 파일 검증.  실행: npm run verify
import { readFileSync } from 'node:fs'
import { simulate, timeline, uniformPayments, weightedMonths, taxedInterest } from '../src/lib/calc.js'
import { resolvePlan, maxMonthsFor } from '../src/lib/plan.js'
import { youthRate, bestYouthRate, matchConditions, militaryRate, militaryPayout, militaryCombo, bestMilitaryPair } from '../src/lib/bankRates.js'
import { checkEligibility } from '../src/lib/eligibility.js'

const load = (f) => JSON.parse(readFileSync(new URL(`../src/data/${f}`, import.meta.url), 'utf8'))
const policies = load('policies.json')
const youth = load('banksYouthFuture.json')
const military = load('banksMilitary.json')
const P = policies.product
let failed = 0
const check = (ok, msg) => { if (!ok) failed++; console.log(`${ok ? '  통과' : '✗ 실패'}  ${msg}`) }
const run = ({ monthly = 500000, months = 36, ...o }) => simulate({ payments: uniformPayments(monthly, months, P.termMonths), baseRate: P.baseRate, taxRate: P.generalTaxRate, ...o })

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
  const back = taxedInterest({ weighted: weightedMonths(uniformPayments(500000, months, 36)), rate: r.equivalentRate, taxRate: P.generalTaxRate })
  check(Math.abs(back - (r.total - r.principal)) < 1, `${months}개월·기여금 ${matchRate}%: 연 ${r.equivalentRate.toFixed(2)}% 과세 적금의 세후 이자 = ${Math.round(back).toLocaleString()}원`)
}

console.log('\n[3] 월별 그래프의 마지막 값 = 최종 수령액')
for (const months of [1, 20, 36]) {
  const o = { payments: uniformPayments(330000, months, 36), rate: 6.3, matchRate: 25, baseRate: P.baseRate }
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

console.log('\n[5] 구간별 납입')
const cap = P.monthlyMax
const plan = (segments, last) => resolvePlan({ segments: segments.map(([months, man]) => ({ months, amount: man * 10000 })), last: { mode: 'direct', amount: 0, target: 0, ...last } }, 36, cap)
const calc = (payments, rate = 7, matchRate = 6) => simulate({ payments, rate, matchRate, baseRate: P.baseRate, taxRate: P.generalTaxRate })
for (const matchRate of [0, 6, 12, 15, 25]) {
  const a = calc(plan([], { amount: 500000 }).payments, 7, matchRate)
  const b = run({ rate: 7, matchRate })
  check(JSON.stringify(a) === JSON.stringify(b), `한 구간 36개월·50만 원 = 균등 납입 (기여금 ${matchRate}%, ${Math.round(a.total).toLocaleString()}원)`)
}
{
  const p = plan([[12, 30]], { amount: 500000 })
  // 손 계산: 30만×(36+…+25)=30만×366, 50만×(24+…+1)=50만×300 → 이자 = 2억5,980만 × (7% + 6%×5%) ÷ 12
  const interest = (259800000 * 0.073) / 12
  const r = calc(p.payments)
  check(p.rows[1].start === 13 && p.rows[1].end === 36 && p.rows[1].months === 24, '1~12개월 입력 → 나머지 13~36개월(24개월) 자동')
  check(r.principal === 15600000 && r.contribution === 936000 && Math.abs(r.interest - interest) < 0.01, `12개월 30만 + 24개월 50만: 원금 1,560만, 기여금 93.6만, 이자 ${Math.round(r.interest).toLocaleString()}원 (손 계산 ${Math.round(interest).toLocaleString()}원)`)
  check(p.unused === 2400000, '못 쓴 한도 240만 원')
}
{
  const over = plan([[12, 30]], { mode: 'target', target: 18000000 })
  check(over.target.exceeds && over.rows.at(-1).amount === 500000 && over.target.maxPrincipal === 15600000 && over.target.shortage === 2400000, `목표 1,800만: 월 ${over.target.needed / 10000}만 필요 → 한도 초과 경고, 가능 최대 1,560만, 부족 240만`)
  const ok = plan([[12, 30]], { mode: 'target', target: 12000000 })
  check(!ok.target.exceeds && ok.rows.at(-1).amount === 350000, '목표 1,200만: 월 35만 원, 경고 없음')
  const edge = plan([[12, 30]], { mode: 'target', target: 15600000 })
  check(!edge.target.exceeds && edge.rows.at(-1).amount === 500000, '목표 1,560만: 딱 월 50만 원이면 경고 없음')
  const met = plan([[12, 30]], { mode: 'target', target: 3000000 })
  check(met.target.alreadyMet && met.rows.at(-1).amount === 0, '이미 목표를 넘으면 나머지 0원')
}
{
  const p = plan([[6, 10], [12, 20]], { amount: 0 })
  check(p.rows.map((r) => `${r.start}-${r.end}`).join() === '1-6,7-18,19-36' && p.payments.length === 36, '세 구간 1~6 / 7~18 / 19~36, 마지막 0원 가능')
  check(maxMonthsFor([{ months: 10 }, { months: 5 }], 0, 36) === 30, '앞 구간 합계는 35개월까지만')
  let blocked = false
  try { plan([[20, 1], [16, 1]], {}) } catch { blocked = true }
  check(blocked, '앞 구간 합계 36개월은 막힘')
}

console.log('\n[6] 청년미래적금 은행별 우대금리')
const open = youth.banks.filter((b) => b.status === '공시됨')
for (const b of open) {
  // 모든 체크박스 조합을 검사
  const ids = b.conditions.map((x) => x.id)
  let top = 0
  for (let m = 0; m < 2 ** ids.length; m++) top = Math.max(top, youthRate(b, new Set(ids.filter((_, i) => m & (1 << i)))).rate)
  const total = b.conditions.reduce((a, x) => a + x.rate, 0)
  check(top === b.maxRate && b.maxRate === b.baseRate + b.maxBonus, `${b.name}: 조건 합계 ${total.toFixed(1)}%p → 최고 ${top}% (상한 ${b.maxRate}%)`)
}
{
  const by = (id) => open.find((b) => b.id === id)
  check(youthRate(by('woori'), new Set(['salary', 'first', 'card'])).bonus === 2, '우리은행 기본 우대 2.5%p → 2.0%p로 제한')
  check(bestYouthRate(by('woori'), { joined: false }) === 7.7 && bestYouthRate(by('epost'), { joined: false }) === 7, '기간이 끝난 이벤트 제외: 우리 7.7%, 우체국 7.0%')
  check(youthRate(by('kakao'), new Set(['card30', 'card50'])).bonus === 0.6, '카카오뱅크 카드 우대는 둘 중 높은 하나만')
  const pick = (mainBank) => matchConditions(by('shinhan'), new Set(['salary', 'first']), { mainBank, joined: false })
  const w = (set) => matchConditions(by('woori'), new Set(set), { mainBank: '', joined: false })
  check(!w(['salary']).has('salary') && w(['salary', 'marketing']).has('salary'), '우리은행 소득 입금 우대는 마케팅 동의가 있어야 적용')
  check(pick('kb').has('salaryNew') && !pick('shinhan').has('salaryNew') && !pick('shinhan').has('first'), '주거래 은행이면 첫 거래 우대 제외')
}

console.log('\n[7] 군적금')
{
  const E = military.product.example
  const r = militaryPayout([{ amount: E.monthly, rate: E.rate }], E.months, military.product.matchRate)
  check(Math.abs(r.total - E.total) < 0.01 && Math.abs(r.interest - E.interest) < 0.01, `국방부 예시 (월 40만·18개월·5%): ${r.total}만 = 공식 ${E.total}만`)
  const rate = (id, o) => militaryRate(military.banks.find((b) => b.id === id), military.terms, o)
  check([1, 2, 3, 5, 6, 11, 12, 14, 15, 24].map((months) => rate('nh', { months }).base).join() === '2.7,2.7,2.8,2.8,3,3,4.5,4.5,5,5', '가입 기간별 기본금리 구간')
  // 은행이 공시한 '최고 우대' 합계와 비교
  for (const [id, months, max] of [['shinhan', 18, 5.6], ['hana', 18, 5.5], ['kb', 18, 5], ['epost', 18, 6], ['epost', 5, 5.4], ['woori', 18, 1], ['woori', 2, 0.4], ['shinhan', 5, 0], ['gwangju', 18, 0.5], ['im', 18, 0.5]]) {
    const x = rate(id, { months, special: true })
    check(Math.abs(x.general + x.special - max) < 1e-9, `${id} ${months}개월: 우대 합계 ${(x.general + x.special).toFixed(1)}%p = 공시 최고 ${max}%p`)
  }
  {
    const bank = (id) => military.banks.find((b) => b.id === id)
    const o = { months: 18, categories: new Set(['salary', 'housing']), special: false }
    const combo = militaryCombo([{ bank: bank('shinhan'), amount: 30 }, { bank: bank('kb'), amount: 25 }], military.terms, o)
    // 급여 1.8%p는 신한(30만), 청약 1.0%p는 국민(25만)에만 붙어야 함
    check(combo[0].rate === 6.8 && combo[1].rate === 6, '급여·청약 우대는 두 은행에 겹쳐 더하지 않음 (신한 6.8%, 국민 6.0%)')
    check(bestMilitaryPair(military.banks, military.terms, [30, 25], o).join() === 'shinhan,kb', '두 은행 추천: 신한 30만 + 국민 25만')
  }
  check(rate('kb', { months: 18 }).special === 0, '취약계층 우대는 따로 고르지 않으면 포함되지 않음')
  check(rate('nh', { months: 18, amount: 25 }).general === 0.5 && rate('nh', { months: 18, amount: 30 }).general === 1, '농협 월 30만 원 조건은 25만 원이면 제외')
  const two = militaryPayout([{ amount: 30, rate: 7 }, { amount: 25, rate: 6 }], 18, 100)
  check(two.monthly === 55 && Math.abs(two.averageRate - 360 / 55) < 1e-9, `두 은행 30만+25만 평균 금리 ${two.averageRate.toFixed(2)}%`)
}

console.log('\n[8] 데이터 파일 형식')
const date = /^\d{4}-\d{2}-\d{2}$/
const bad = []
const url = (u) => typeof u === 'string' && u.startsWith('https://')
const meta = (n, o) => { if (!url(o.sourceUrl) || !date.test(o.lastUpdated)) bad.push(`${n}: 링크/기준일`) }
const abilities = new Set([...youth.abilities.map((a) => a.id), 'event'])
for (const b of youth.banks) {
  meta(b.name, b)
  if (!['공시됨', '출시 예정'].includes(b.status)) bad.push(`${b.name}: status`)
  if (b.status === '출시 예정' && (b.maxRate !== null || b.conditions.length)) bad.push(`${b.name}: 출시 전 금리가 들어 있음`)
  if (new Set(b.conditions.map((x) => x.id)).size !== b.conditions.length) bad.push(`${b.name}: 조건 id 중복`)
  for (const x of b.conditions) if (!(x.rate > 0) || !x.desc || !x.needs.every((n) => abilities.has(n)) || !['쉬움', '보통', '까다로움', '자격 조건'].includes(x.difficulty)) bad.push(`${b.name}: ${x.name}`)
}
const cats = new Set(military.categories.map((x) => x.id))
for (const b of military.banks) {
  meta(b.name, b)
  if (b.baseRates.length !== military.terms.length || b.baseRates.some((r) => !(r > 0))) bad.push(`${b.name}: 기본금리`)
  for (const x of b.conditions) if (!(x.rate > 0) || !x.desc || !cats.has(x.category)) bad.push(`${b.name}: ${x.name}`)
}
meta('군적금 제도', military.product)
for (const [n, o] of [...Object.entries(policies.bases), ['eligibility', policies.eligibility], ['officialExamples', ex], ['leapSwitch', policies.leapSwitch], ...policies.schedule.map((s) => [s.label, s])]) meta(`policies ${n}`, o)
bad.forEach((b) => console.log('   ', b))
check(bad.length === 0, `청년미래적금 ${youth.banks.length}곳, 군적금 ${military.banks.length}곳: 필수 항목·링크·기준일`)

console.log(failed ? `\n${failed}개 실패\n` : '\n모든 검증 통과\n')
process.exit(failed ? 1 : 0)
