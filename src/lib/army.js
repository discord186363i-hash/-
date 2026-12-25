// 군적금 "내 조건" → 은행별 예상 금리 → TOP 2 → 만기 금액
// 금액 단위: 월 납입액은 만 원, 결과는 원
import { breakdown, fits, isOpen, today } from './bankRates.js'

const sum = (list, f) => list.reduce((a, x) => a + f(x), 0)
export const PERSON_MAX = 55
export const BANK_MAX = 30

/** 조건 체크 저장용 이름표. 예: "epost:first" */
export const keyOf = (bank, x) => `${bank.id}:${x.id}`

/** 우대조건을 화면의 묶음으로 분류 */
export function groupOf(x) {
  if (x.kind === 'event') return 'event'
  return ['special', 'salary', 'housing', 'card', 'autosave', 'first'].find((n) => x.needs.includes(n)) ?? 'easy'
}

/** 묶음에 들어 있는 [은행, 조건] 목록 */
export const groupItems = (banks, group) => banks.flatMap((bank) => bank.conditions.filter((x) => groupOf(x) === group).map((x) => ({ bank, x, key: keyOf(bank, x) })))

/** 처음 상태: 자동이체만 켜 두고, 급여는 가장 유리한 은행 한 곳에 넣음 */
export const newArmy = (banks) => ({ months: 18, salaryBank: 'auto', housingBank: '', special: false, on: groupItems(banks, 'autosave').map((i) => i.key) })

/** 이 은행에서 채워지는 조건. salaryAt = 급여를 받는 은행 (한 곳뿐) */
export function armyChecked(bank, army, salaryAt, { amount = null, date = today() } = {}) {
  const on = (x) => ({
    salary: () => salaryAt === bank.id,
    housing: () => army.housingBank === bank.id, // 청약통장은 전 금융기관에 하나뿐
    special: () => army.special,
  }[groupOf(x)] ?? (() => army.on.includes(keyOf(bank, x))))()
  return new Set(bank.conditions.filter((x) => on(x) && isOpen(x, { date }) && fits(x, { months: army.months, amount })).map((x) => x.id))
}

export function armyRate(bank, army, salaryAt, terms, { amount = null, date = today() } = {}) {
  const r = breakdown(bank, armyChecked(bank, army, salaryAt, { amount, date }), { terms, months: army.months, amount })
  const part = (kind) => Math.round(sum(r.items.filter((i) => i.x.kind === kind), (i) => i.applied * 100)) / 100
  return { bank, ...r, general: part('general'), special: part('special'), event: part('event') }
}

const score = (r, amount) => Math.round(r.rate * 100) * amount

/**
 * 모든 은행을 동시에 계산해 상위 두 곳을 뽑음
 * - 급여가 '자동'이면 급여를 받을 은행 한 곳을 바꿔 가며 두 은행 이자 합이 가장 큰 경우를 고름
 * - 1순위(금리가 더 높은 곳)에 30만 원, 2순위에 25만 원
 */
export function rankArmy(banks, army, terms, { date = today() } = {}) {
  const spots = army.salaryBank === 'auto'
    ? [...banks.filter((b) => b.conditions.some((x) => groupOf(x) === 'salary' && fits(x, { months: army.months }))).map((b) => b.id), null]
    : [army.salaryBank || null]
  const results = spots.map((salaryAt) => {
    const at = (bank, amount) => armyRate(bank, army, salaryAt, terms, { amount, date })
    const high = banks.map((b) => at(b, BANK_MAX))
    const low = banks.map((b) => at(b, PERSON_MAX - BANK_MAX))
    let best = null
    high.forEach((a, i) => low.forEach((b, j) => {
      if (i === j || a.rate < b.rate) return
      const s = score(a, BANK_MAX) + score(b, PERSON_MAX - BANK_MAX)
      if (!best || s > best.s) best = { s, i, j }
    }))
    // 순위표: 1순위는 30만 원, 나머지는 25만 원을 넣는다고 보고 계산 (농협처럼 납입액 조건이 있는 은행 때문)
    const rows = banks.map((_, k) => (k === best.i ? high[k] : low[k])).sort((a, b) => b.rate - a.rate || (b.bank === banks[best.i]) - (a.bank === banks[best.i]) || (b.bank === banks[best.j]) - (a.bank === banks[best.j]))
    return { salaryAt, s: best.s, pair: [banks[best.i].id, banks[best.j].id], rows }
  })
  const top = results.reduce((a, b) => (b.s > a.s ? b : a))
  const [first, second] = top.pair.map((id) => top.rows.find((r) => r.bank.id === id).rate)
  const rows = top.rows.map((r) => ({
    ...r,
    place: r.rate === first ? 1 : r.rate === second ? 2 : null,
    tied: (r.rate === first || r.rate === second) && top.rows.filter((o) => o.rate === r.rate).length > 1,
  }))
  return { ...top, rows, sameSalary: results.filter((r) => r !== top && r.s === top.s && r.salaryAt).map((r) => ({ salaryAt: r.salaryAt, pair: r.pair })) }
}

/** 직접 고른 두 은행의 금리. 급여가 '자동'이면 둘 중 이자가 더 많아지는 쪽에 넣음 */
export function pairRates(picks, army, terms, { date = today() } = {}) {
  const spots = army.salaryBank === 'auto' ? picks.map((p) => p.bank.id) : [army.salaryBank || null]
  const options = spots.map((salaryAt) => picks.map((p) => ({ amount: p.amount, ...armyRate(p.bank, army, salaryAt, terms, { amount: p.amount, date }) })))
  const total = (list) => sum(list, (r) => score(r, r.amount))
  return options.reduce((a, b) => (total(b) > total(a) ? b : a))
}

/** 한 은행 금액을 바꿀 때 한도를 지키게 맞춤. limited = 한도에 걸려 줄었는지 */
export function limitAmount(amounts, i, value) {
  const max = Math.min(BANK_MAX, PERSON_MAX - amounts[1 - i])
  const v = Math.min(max, Math.max(0, value))
  return { amounts: amounts.map((a, j) => (j === i ? v : a)), limited: value > max, max }
}

/** 만기 금액 (원). accounts = [{ amount: 만 원, rate: % }] */
export function armyPayout(accounts, months, matchRate) {
  const interests = accounts.map((a) => Math.round((a.amount * 10000 * a.rate * months * (months + 1)) / 2 / 100 / 12))
  const monthly = sum(accounts, (a) => a.amount)
  const principal = monthly * 10000 * months
  const interest = sum(interests, (x) => x)
  const matching = Math.round((principal * matchRate) / 100)
  return { monthly, principal, interests, interest, matching, total: principal + interest + matching, averageRate: monthly ? sum(accounts, (a) => a.amount * a.rate) / monthly : 0 }
}
