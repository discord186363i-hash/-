// 계산식 + 데이터 파일 검증.  실행: npm run verify
import { readFileSync } from 'node:fs'
import { simulate, timeline, uniformPayments, weightedMonths, taxedInterest } from '../src/lib/calc.js'
import { resolvePlan, maxMonthsFor } from '../src/lib/plan.js'
import { breakdown, bestRates, checkedConditions, isOpen, extraInterest, militaryPayout, militaryCombo, bestMilitaryPair } from '../src/lib/bankRates.js'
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

console.log('\n[6] 메뉴 구조')
{
  const { MENU } = await import('../src/menu.js')
  check(MENU.map((m) => m.label).join() === '청년미래적금,군적금', `상위 메뉴 ${MENU.length}개: ${MENU.map((m) => m.label).join(', ')}`)
  check(MENU.every((m) => m.tabs.length === 2), `하위 탭: ${MENU.map((m) => m.tabs.map((x) => x.label).join(' / ')).join(' | ')}`)
}

const DATE = '2026-12-25'
const near = (a, b) => Math.abs(a - b) < 1e-9
/** 모든 체크 조합에서 상한을 넘는지 */
const everyCombo = (b, ctx) => {
  const ids = b.conditions.map((x) => x.id)
  let top = 0
  let ok = true
  for (let m = 0; m < 2 ** ids.length; m++) {
    const r = breakdown(b, new Set(ids.filter((_, i) => m & (1 << i))), ctx)
    if (b.bonusCap != null && r.bonus > b.bonusCap + 1e-9) ok = false
    for (const [g, cap] of Object.entries(b.groupCaps ?? {})) if (r.items.filter((i) => i.x.group === g).reduce((a, i) => a + i.applied, 0) > cap + 1e-9) ok = false
    if (!near(r.raw, r.bonus + r.over) || !near(r.rate, r.base + r.bonus)) ok = false
    top = Math.max(top, r.rate)
  }
  return { ok, top }
}

console.log('\n[7] 청년미래적금 은행별 금리')
const open = youth.banks.filter((b) => b.status === '공시됨')
check(open.length === 14, '취급기관 14곳 모두 있음')
for (const b of open) {
  const { ok, top } = everyCombo(b)
  check(ok && near(top, b.publishedMax), `${b.name}: 기본 ${b.baseRate} + 우대(상한 ${b.bonusCap}) = ${top}% = 공시 최고 ${b.publishedMax}%, 모든 체크 조합에서 상한 이하`)
}
{
  const by = (id) => open.find((b) => b.id === id)
  const g = (id) => bestRates(by(id), { date: DATE }).general.rate
  check(near(g('woori'), 7.7) && near(g('epost'), 7), '이벤트를 뺀 일반 최고금리: 우리 7.7%, 우체국 7.0%')
  const w = breakdown(by('woori'), new Set(['salary', 'first', 'card']))
  check(near(w.raw, 2.5) && near(w.bonus, 2) && near(w.over, 0.5), '우리은행: 단순 합계 2.5%p → 묶음 한도 2.0%p, 초과분 0.5%p')
  const i = breakdown(by('ibk'), new Set(by('ibk').conditions.map((x) => x.id)))
  check(near(i.raw, 3.5) && near(i.bonus, 3) && near(i.over, 0.5), '기업은행: 단순 합계 3.5%p → 한도 3.0%p, 초과분 0.5%p')
  check(near(breakdown(by('kakao'), new Set(['card30', 'card50'])).bonus, 0.6), '카카오뱅크 카드 우대는 둘 중 높은 하나만')
  const pick = (id, list, o = {}) => checkedConditions(by(id), { mainBank: '', overrides: {}, abilities: new Set(list), ...o }, { date: DATE })
  check(pick('shinhan', ['salary', 'first']).has('salaryNew') && !pick('shinhan', ['salary', 'first'], { mainBank: 'shinhan' }).has('salaryNew'), '주거래 은행이면 첫 거래 우대 제외')
  check(!pick('woori', ['salary']).has('salary') && pick('woori', ['salary', 'marketing']).has('salary'), '우리은행 소득 입금 우대는 마케팅 동의가 있어야 적용')
  const weighted = weightedMonths(uniformPayments(500000, 36, 36))
  const diff = run({ rate: 7, matchRate: 6 }).interest - run({ rate: 5, matchRate: 6 }).interest
  check(near(Math.round(extraInterest(weighted, 2)), Math.round(diff)), `추가 이자 환산 = 시뮬레이터 이자 차이 (월 50만, +2.0%p: ${Math.round(diff).toLocaleString()}원)`)
}

console.log('\n[8] 군적금')
{
  const E = military.product.example
  const terms = military.terms
  const r = militaryPayout([{ amount: E.monthly, rate: E.rate }], E.months, military.product.matchRate)
  check(near(r.total, E.total) && near(r.interest, E.interest), `국방부 예시 (월 40만·18개월·5%): ${r.total}만 = 공식 ${E.total}만`)
  const by = (id) => military.banks.find((b) => b.id === id)
  check([1, 2, 3, 5, 6, 11, 12, 14, 15, 24].map((months) => breakdown(by('nh'), new Set(), { terms, months }).base).join() === '2.7,2.7,2.8,2.8,3,3,4.5,4.5,5,5', '가입 기간별 기본금리 구간')
  for (const b of military.banks) {
    const ctx = { terms, months: 18, joined: true }
    const part = (kinds) => b.conditions.filter((x) => kinds.includes(x.kind)).reduce((a, x) => a + x.rate, 0)
    const total = Math.min(part(['general', ...b.publishedIncludes]), b.bonusCap ?? Infinity)
    const { general } = bestRates(b, ctx)
    check(near(total, b.publishedBonus) && near(general.rate, 5 + Math.min(part(['general']), b.bonusCap ?? Infinity)) && everyCombo(b, ctx).ok,
      `${b.name}: 일반 최고 ${general.rate.toFixed(1)}%${part(['special']) ? ` | 기초생활수급자 +${part(['special'])}%p 별도` : ''}${part(['event']) ? ` | 이벤트 +${part(['event'])}%p 별도` : ''} | 공시 우대 합계 ${b.publishedBonus}%p 일치`)
  }
  const short = (id, months) => bestRates(by(id), { terms, months, joined: true })
  check(near(short('epost', 5).all.bonus, 5.4) && near(short('woori', 2).all.bonus, 0.4) && short('shinhan', 5).all.bonus === 0 && short('nh', 5).all.bonus === 0, '짧은 가입 기간: 우체국 5.4%p, 우리 0.4%p, 신한·농협 0')
  check(near(breakdown(by('nh'), new Set(['amount']), { terms, months: 18, amount: 25 }).bonus, 0), '농협 월 30만 원 조건은 25만 원이면 제외')
  check(isOpen(by('kb').conditions.find((x) => x.kind === 'event'), { date: '2027-01-25' }) && !isOpen(by('kb').conditions.find((x) => x.kind === 'event'), { date: '2027-01-26' }), '국민은행 이벤트는 2027-01-25까지만 열림 (날짜가 지나면 자동 마감)')

  const ctx = { terms, months: 18, date: DATE }
  const pick = { mainBank: '', overrides: {}, abilities: new Set(['salary', 'housing']) }
  const pair = [{ bank: by('shinhan'), amount: 30 }, { bank: by('kb'), amount: 25 }]
  const combo = militaryCombo(pair, { salary: 0, housing: 1 }, pick, ctx)
  check(combo[0].rate === 6.8 && combo[1].rate === 6, '급여·청약 우대는 두 은행에 겹쳐 더하지 않음 (신한 6.8%, 국민 6.0%)')
  const two = militaryPayout([{ amount: 30, rate: 7 }, { amount: 25, rate: 6 }], 18, 100)
  check(two.monthly === 55 && near(two.averageRate, 360 / 55), `두 은행 30만+25만 평균 금리 ${two.averageRate.toFixed(2)}%`)
  const top = bestMilitaryPair(military.banks, [30, 25], pick, ctx)
  check(top.score === 30 * 680 + 25 * 600, `두 은행 추천: ${top.ids.join(' + ')} (평균 ${(top.score / 5500).toFixed(2)}%)`)
}

console.log('\n[9] 데이터 파일 형식')
const date = /^\d{4}-\d{2}-\d{2}$/
const bad = []
const url = (u) => typeof u === 'string' && u.startsWith('https://')
const meta = (n, o) => { if (!url(o.sourceUrl) || !date.test(o.lastUpdated)) bad.push(`${n}: 링크/기준일`) }
for (const [name, data, n] of [['청년미래적금', youth, 15], ['군적금', military, 14]]) {
  if (data.banks.length !== n) bad.push(`${name}: 은행 수`)
  const needs = new Set([...data.abilities.map((a) => a.id), 'event'])
  for (const b of data.banks) {
    meta(`${name} ${b.name}`, b)
    if (b.productUrl && !url(b.productUrl)) bad.push(`${b.name}: 상품 링크`)
    if (!['공시됨', '출시 예정'].includes(b.status)) bad.push(`${b.name}: status`)
    if (b.status === '출시 예정' && (b.publishedMax !== null || b.conditions.length)) bad.push(`${b.name}: 출시 전 금리가 들어 있음`)
    if (b.baseRates && (b.baseRates.length !== data.terms.length || b.baseRates.some((r) => !(r > 0)))) bad.push(`${b.name}: 기본금리`)
    if (new Set(b.conditions.map((x) => x.id)).size !== b.conditions.length) bad.push(`${b.name}: 조건 id 중복`)
    for (const x of b.conditions) {
      const ok = x.rate > 0 && x.criteria?.length > 10 && x.tip && 'period' in x && 'caution' in x && x.needs.every((k) => needs.has(k))
        && ['쉬움', '보통', '까다로움'].includes(x.difficulty) && ['common', 'general', 'special', 'event'].includes(x.kind)
        && (x.kind !== 'event' || x.until) && (x.kind === 'special') === x.needs.includes('special')
      if (!ok) bad.push(`${name} ${b.name}: ${x.name}`)
    }
  }
}
meta('군적금 제도', military.product)
for (const [n, o] of [...Object.entries(policies.bases), ['eligibility', policies.eligibility], ['officialExamples', ex], ['leapSwitch', policies.leapSwitch], ...policies.schedule.map((s) => [s.label, s])]) meta(`policies ${n}`, o)
bad.forEach((b) => console.log('   ', b))
check(bad.length === 0, `청년미래적금 ${youth.banks.length}곳, 군적금 ${military.banks.length}곳: 필수 항목·링크·기준일`)

console.log(failed ? `\n${failed}개 실패\n` : '\n모든 검증 통과\n')
process.exit(failed ? 1 : 0)
