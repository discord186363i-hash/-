// 계산식 + 데이터 파일 검증.  실행: npm run verify
import { readFileSync } from 'node:fs'
import { simulate, timeline, uniformPayments, weightedMonths, taxedInterest } from '../src/lib/calc.js'
import { armyRate, armyPayout, armyChecked, rankArmy, pairRates, limitAmount, newArmy, groupItems, keyOf } from '../src/lib/army.js'
import { addCombo, compareCombos, loadCombos, removeCombo, renameCombo, replaceCombo, storeCombos, STORAGE_KEY } from '../src/lib/savedCombos.js'
import { resolvePlan, maxMonthsFor } from '../src/lib/plan.js'
import { breakdown, bestRates, checkedConditions, isOpen, extraInterest } from '../src/lib/bankRates.js'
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

console.log('\n[6] 청년미래적금 은행별 금리')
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

console.log('\n[7] 군적금 은행별 금리')
{
  const E = military.product.example
  const terms = military.terms
  const r = armyPayout([{ amount: E.monthly, rate: E.rate }], E.months, military.product.matchRate)
  check(r.total === E.total * 10000 && r.interest === E.interest * 10000, `국방부 예시 (월 40만·18개월·5%): ${r.total.toLocaleString()}원 = 공식 ${E.total}만`)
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
  check(isOpen(by('kb').conditions.find((x) => x.kind === 'event'), { date: '2027-01-25' }) && !isOpen(by('kb').conditions.find((x) => x.kind === 'event'), { date: '2027-01-26' }), '국민은행 이벤트는 2027-01-25까지만 열림 (날짜가 지나면 자동 마감)')}

console.log('\n[8] 군적금 TOP 2 자동 선정')
{
  const { banks, terms } = military
  const opt = { date: DATE }
  const none = { months: 18, salaryBank: '', housingBank: '', special: false, on: [] }
  const all = (army = {}) => ({ ...none, on: banks.flatMap((b) => b.conditions.map((x) => keyOf(b, x))), special: true, ...army })
  const rates = (army, amount = 30) => Object.fromEntries(banks.map((b) => [b.id, armyRate(b, army, army.salaryBank || null, terms, { ...opt, amount }).rate]))
  // 조건을 모두 켰을 때 (급여·청약을 각 은행에 둔 경우)
  check(banks.every((b) => {
    const r = armyRate(b, all({ housingBank: b.id }), b.id, terms, { ...opt, amount: 30 })
    return near(r.rate, 5 + Math.min(b.publishedBonus + (b.publishedIncludes.includes('event') ? 0 : b.conditions.filter((x) => x.kind === 'event').reduce((a, x) => a + x.rate, 0)), b.bonusCap ?? Infinity))
  }), '모든 조건을 체크해도 은행별 우대 상한과 공시 합계를 넘지 않음')
  // 청약 보유 은행
  const base = rates(none)
  check(banks.every((h) => {
    const changed = banks.filter((b) => rates({ ...none, housingBank: h.id })[b.id] !== base[b.id]).map((b) => b.id)
    const expected = h.conditions.some((x) => x.needs.includes('housing')) ? [h.id] : []
    return changed.join() === expected.join()
  }), '주택청약 보유 은행을 바꾸면 그 은행만 금리가 오름 (14개 은행 모두 확인)')
  check(banks.every((s) => banks.filter((b) => rates({ ...none, salaryBank: s.id })[b.id] !== base[b.id]).every((b) => b.id === s.id)), '급여이체 우대도 고른 은행 한 곳에만 적용')
  check([6, 12, 15].map((months) => rates({ ...none, months }).nh).join() === '3,4.5,5', '기간별 기본금리가 순위 계산에 반영됨')
  const club = rates({ ...none, on: ['kb:club'] })
  check(near(club.kb, 5.5) && !armyChecked(banks.find((b) => b.id === 'kb'), { ...none, on: ['kb:club'] }, null, { date: '2027-01-26' }).has('club'), 'KB 밀리터리클럽 +0.5%p, 2027-01-26부터 자동 제외')

  // 모든 순서쌍을 따로 계산한 값과 비교
  const samples = [newArmy(banks), all({ salaryBank: 'auto', housingBank: 'kb' }), all({ salaryBank: 'auto', housingBank: 'ibk', special: false }), { ...none, on: ['epost:first', 'nh:amount'], salaryBank: 'auto', housingBank: 'nh' }, { ...none, months: 6, salaryBank: 'auto' }]
  for (const [n, army] of samples.entries()) {
    const r = rankArmy(banks, army, terms, opt)
    let best = 0
    for (const s of army.salaryBank === 'auto' ? [null, ...banks.map((b) => b.id)] : [army.salaryBank || null])
      for (const a of banks) for (const b of banks) {
        if (a === b) continue
        const x = armyRate(a, army, s, terms, { ...opt, amount: 30 }).rate
        const y = armyRate(b, army, s, terms, { ...opt, amount: 25 }).rate
        if (x >= y) best = Math.max(best, Math.round((x * 30 + y * 25) * 100))
      }
    const marks = r.rows.filter((x) => x.place)
    check(r.s === best && r.rows[0].bank.id === r.pair[0] && marks.length >= 2 && r.rows.every((x, i, l) => !i || l[i - 1].rate >= x.rate),
      `예시 ${n + 1}: ${r.pair.join(' + ')} (급여 ${r.salaryAt ?? '없음'}, 표시 ${marks.map((x) => `${x.bank.id} ${x.rate}%${x.tied ? ' 동률' : ''}`).slice(0, 4).join(', ')}${marks.length > 4 ? ' …' : ''}) = 전체 조합 중 최대`)
  }
  const pair = pairRates([{ bank: banks.find((b) => b.id === 'shinhan'), amount: 30 }, { bank: banks.find((b) => b.id === 'kb'), amount: 25 }], { ...none, salaryBank: 'auto', housingBank: 'kb' }, terms, opt)
  check(pair[0].rate === 6.8 && pair[1].rate === 6, '직접 고른 신한 30만 + 국민 25만: 급여는 신한에만, 청약은 국민에만 (6.8%, 6.0%)')

  // 납입 한도
  let safe = true
  let amounts = [30, 25]
  for (let n = 0; n < 5000; n++) {
    amounts = limitAmount(amounts, n % 2, ((n * 37) % 90) - 10).amounts
    if (amounts[0] + amounts[1] > 55 || amounts.some((a) => a > 30 || a < 0)) safe = false
  }
  const over = limitAmount([30, 25], 1, 30)
  check(safe && over.limited && over.amounts.join() === '30,25', '합계 55만 원·은행당 30만 원을 넘길 수 없음 (5,000번 바꿔 확인), 넘으면 경고')
  // 손 계산: 30만×6.8%×(18×19÷2)÷12 = 290,700원, 25만×6%×171÷12 = 213,750원
  const pay = armyPayout([{ amount: 30, rate: 6.8 }, { amount: 25, rate: 6 }], 18, 100)
  check(pay.interests.join() === '290700,213750' && pay.principal === 9900000 && pay.matching === 9900000 && pay.total === 20304450, `만기 금액: 원금 990만 + 이자 504,450 + 매칭 990만 = ${pay.total.toLocaleString()}원 (손 계산과 같음)`)
  check(near(pay.averageRate, 354 / 55), `가중평균 금리 ${pay.averageRate.toFixed(2)}%`)
  const keys = new Set(['salary', 'housing', 'special', 'card', 'autosave', 'first', 'easy', 'event'].flatMap((g) => groupItems(banks, g).map((i) => i.key)))
  check(keys.size === banks.reduce((a, b) => a + b.conditions.length, 0), `모든 우대조건 ${keys.size}개가 조건 체크 화면에 들어 있음`)
}

console.log('\n[9] 저장한 조합 비교함')
{
  const item = (id, total, months = 18) => ({ id, name: id, months, total, interest: total - 19800000, banks: [{ id: 'kb', name: 'KB', amount: 30, rate: 5 }], conditions: [], army: { on: [] } })
  let list = []
  for (const [id, total] of [['a', 20304450], ['b', 20227500], ['c', 20350000], ['d', 20227500], ['e', 20300000]]) list = addCombo(list, item(id, total)).list
  const full = addCombo(list, item('f', 1))
  check(list.length === 5 && !full.ok && full.list.length === 5, '5개까지만 저장, 6번째는 막힘')
  const r = compareCombos(list, null)
  check(r.base.id === 'c' && r.rows.map((x) => x.diff).join() === '0,-45550,-50000,-122500,-122500' && r.rows.map((x) => x.gain).join() === '122500,76950,72500,0,0', '기준(1위) 대비 차이와 최저 대비 이익이 손 계산과 같음')
  check(r.rows.map((x) => x.rank).join() === '1,2,3,4,4', '금액이 같으면 같은 순위')
  const b = compareCombos(list, 'b')
  check(b.rows[0].diff === 122500 && b.rows.find((x) => x.id === 'd').diff === 0, '기준을 바꾸면 차이도 다시 계산')
  const replaced = replaceCombo(list, 'b', item('new', 20400000))
  check(replaced.length === 5 && replaced[1].id === 'b' && compareCombos(replaced, null).base.id === 'b', '덮어쓰기: 개수는 그대로, 내용만 바뀜')
  check(removeCombo(list, 'c').length === 4 && compareCombos(removeCombo(list, 'c'), 'c').base.id === 'a', '기준 조합을 삭제하면 1위가 새 기준')
  check(renameCombo(list, 'a', ' 추천 ')[0].name === '추천' && renameCombo(list, 'a', '  ')[0].name === 'a', '이름 변경, 빈 이름은 무시')
  check(!r.mixedMonths && compareCombos([...list.slice(1), item('z', 1, 21)], null).mixedMonths, '기간이 다른 조합이 섞이면 알림')
  const box = { v: {}, getItem(k) { return this.v[k] ?? null }, setItem(k, x) { this.v[k] = x } }
  storeCombos(box, list)
  check(JSON.stringify(loadCombos(box)) === JSON.stringify(list), '브라우저 저장소에 저장하고 그대로 다시 불러옴')
  box.v[STORAGE_KEY] = '{깨진 내용'
  check(loadCombos(box).length === 0 && !storeCombos({ setItem() { throw new Error() } }, list), '저장소가 깨지거나 막혀도 오류 없이 동작')
}

console.log('\n[10] 데이터 파일 형식')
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
