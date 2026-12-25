// 은행별 우대금리 계산. 소수점 오차를 피하려고 0.01%p 단위 정수로 더함
// 조건 종류(kind): common 공통 우대 / general 은행별 일반 우대 / special 취약계층 / event 기간 한정
const c = (v) => Math.round(v * 100)
const sum = (list, f) => list.reduce((a, x) => a + f(x), 0)

export const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date())

/** 지금 이 조건을 받을 수 있는 시점인지. 이미 가입한 사람은 지난 이벤트도 직접 고를 수 있음 */
export const isOpen = (x, { joined = false, date = today() } = {}) =>
  joined || (!x.closedToNew && (!x.since || date >= x.since) && (!x.until || date <= x.until))

/** 가입 기간과 월 납입액이 조건에 맞는지 (군적금) */
export const fits = (x, { months = 36, amount = null } = {}) => months >= (x.minMonths ?? 0) && (amount == null || amount >= (x.needsAmount ?? 0))

/** 가입 기간에 맞는 기본금리 */
export const baseRate = (bank, terms, months) => (bank.baseRates ? bank.baseRates[terms.findLastIndex((t) => months >= t.from)] : bank.baseRate)

/**
 * 고른 조건이 금리를 얼마나 올리는지 항목별로 계산
 * 하나만 인정되는 조건 → 묶음 한도 → 은행 전체 한도 순서로 적용하고, 넘친 만큼은 cut에 담음
 */
export function breakdown(bank, checked, { terms, months = 36, amount = null } = {}) {
  const picked = bank.conditions.filter((x) => (x.auto || checked.has(x.id)) && fits(x, { months, amount }))
  const best = {}
  for (const x of picked) if (x.exclusive && !(best[x.exclusive]?.rate >= x.rate)) best[x.exclusive] = x
  const groupLeft = Object.fromEntries(Object.entries(bank.groupCaps ?? {}).map(([g, v]) => [g, c(v)]))
  let left = bank.bonusCap == null ? Infinity : c(bank.bonusCap)
  const items = picked.map((x) => {
    const applied = x.exclusive && best[x.exclusive] !== x ? 0 : Math.min(c(x.rate), left, groupLeft[x.group] ?? Infinity)
    left -= applied
    if (x.group in groupLeft) groupLeft[x.group] -= applied
    return { x, applied: applied / 100, cut: (c(x.rate) - applied) / 100 }
  })
  const base = baseRate(bank, terms, months)
  const raw = sum(items, (i) => c(i.x.rate))
  const bonus = sum(items, (i) => c(i.applied))
  return { base, items, raw: raw / 100, bonus: bonus / 100, over: (raw - bonus) / 100, rate: (c(base) + bonus) / 100 }
}

/** 조건을 모두 채웠을 때의 최고. general은 공통+일반만, all은 특별·기간 한정까지 포함 */
export function bestRates(bank, ctx = {}) {
  const pick = (f) => breakdown(bank, new Set(bank.conditions.filter((x) => isOpen(x, ctx) && f(x)).map((x) => x.id)), ctx)
  const normal = (x) => x.kind === 'common' || x.kind === 'general'
  return { general: pick(normal), all: pick(() => true), noCard: pick((x) => normal(x) && !needsCard(x)) }
}

/** 카드를 써야만 채울 수 있는 조건인지 */
export const needsCard = (x) => !x.cardFree && x.needs.some((n) => n === 'card' || n === 'cardHeavy')

/** 위에서 고른 조건(abilities)과 은행 카드에서 직접 바꾼 체크(overrides)를 합친 결과 */
export function checkedConditions(bank, pick, ctx = {}) {
  const has = (n) => {
    if (n === 'event') return false // 기간 한정 우대는 직접 체크할 때만 더함
    if (n === 'first' && bank.id === pick.mainBank) return false // 주거래 은행은 첫 거래가 아님
    if (n === 'card') return pick.abilities.has('card') || pick.abilities.has('cardHeavy')
    return pick.abilities.has(n)
  }
  const mine = pick.overrides?.[bank.id] ?? {}
  const on = bank.conditions.filter((x) => isOpen(x, ctx) && fits(x, ctx))
    .filter((x) => x.auto || (mine[x.id] ?? ((x.any ? x.needs.some(has) : x.needs.every(has)) && (x.requires ?? []).every(has))))
  // 하나만 인정되는 조건은 더 높은 쪽만 체크된 것으로 봄
  return new Set(on.filter((x) => !x.exclusive || !on.some((y) => y.exclusive === x.exclusive && y.rate > x.rate)).map((x) => x.id))
}

/** 은행 난이도: 은행별 일반 우대를 우대 폭으로 가중 평균 */
export function bankDifficulty(bank) {
  const score = { 쉬움: 1, 보통: 2, 까다로움: 3 }
  const list = bank.conditions.filter((x) => x.kind === 'general')
  if (!list.length) return null
  const avg = sum(list, (x) => score[x.difficulty] * x.rate) / sum(list, (x) => x.rate)
  return avg < 1.5 ? '쉬움' : avg < 2.4 ? '보통' : '까다로움'
}

/** 금리가 bonus(%p)만큼 오를 때 늘어나는 이자. weighted = Σ(납입액 × 남은 개월) */
export const extraInterest = (weighted, bonus) => (weighted * bonus) / 100 / 12

// ---- 군적금 두 은행 조합 ----

/** 한 은행에서만 채울 수 있는 조건 (청약통장은 전 금융기관 1인 1계좌, 급여 통장은 한 곳으로 봄) */
export const ONE_BANK_ONLY = ['salary', 'housing']

/** picks = [{ bank, amount }], shared = { salary: 0 또는 1, housing: 0 또는 1 } (어느 은행에서 받을지) */
export function militaryCombo(picks, shared, pick, ctx) {
  return picks.map(({ bank, amount }, i) => {
    const o = { ...ctx, amount }
    const checked = checkedConditions(bank, pick, o)
    if (picks.length > 1) for (const x of bank.conditions) if (x.needs.some((n) => ONE_BANK_ONLY.includes(n) && shared[n] !== i)) checked.delete(x.id)
    return { bank, amount, ...breakdown(bank, checked, o) }
  })
}

/** 모든 은행 조합 중 평균 금리가 가장 높은 두 곳 */
export function bestMilitaryPair(banks, amounts, pick, ctx) {
  let best = null
  for (const a of banks) for (const b of banks) if (a !== b)
    for (const shared of [{ salary: 0, housing: 0 }, { salary: 0, housing: 1 }, { salary: 1, housing: 0 }, { salary: 1, housing: 1 }]) {
      const score = sum(militaryCombo([{ bank: a, amount: amounts[0] }, { bank: b, amount: amounts[1] }], shared, pick, ctx), (x) => x.amount * c(x.rate))
      if (!best || score > best.score) best = { score, ids: [a.id, b.id], shared }
    }
  return best
}

/** 군적금 만기 금액 (만원 단위). accounts = [{ amount, rate }] */
export function militaryPayout(accounts, months, matchRate) {
  const monthly = sum(accounts, (a) => a.amount)
  const principal = monthly * months
  const interest = sum(accounts, (a) => extraInterest(a.amount * ((months * (months + 1)) / 2), a.rate))
  const matching = (principal * matchRate) / 100
  return { principal, interest, matching, total: principal + interest + matching, monthly, averageRate: monthly ? sum(accounts, (a) => a.amount * a.rate) / monthly : 0 }
}
