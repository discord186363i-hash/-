// 은행별 우대금리 계산. 소수점 오차를 피하려고 0.01%p 단위 정수로 더함
const c = (v) => Math.round(v * 100)

/** 청년미래적금: 이 조건을 지금 새로 가입하는 사람이 받을 수 있는지 (마감된 이벤트 제외) */
export const isOpen = (cond, joined) => joined || !cond.until

/**
 * 청년미래적금 예상 금리
 * 묶음 상한(groupCaps) → 은행 전체 상한(maxBonus) 순서로 적용
 */
export function youthRate(bank, checkedIds) {
  const picked = bank.conditions.filter((x) => x.auto || checkedIds.has(x.id))
  const groups = {}
  const best = {} // 같은 exclusive 묶음에서는 가장 높은 것 하나만
  for (const x of picked) {
    if (x.exclusive) best[x.exclusive] = Math.max(best[x.exclusive] ?? 0, c(x.rate))
    else groups[x.group ?? ''] = (groups[x.group ?? ''] ?? 0) + c(x.rate)
  }
  const raw = Object.values(groups).concat(Object.values(best)).reduce((a, b) => a + b, 0)
  const grouped = Object.entries(groups).reduce((a, [g, v]) => a + Math.min(v, bank.groupCaps?.[g] != null ? c(bank.groupCaps[g]) : Infinity), 0)
  const bonus = Math.min(grouped + Object.values(best).reduce((a, b) => a + b, 0), c(bank.maxBonus))
  return { rate: (c(bank.baseRate) + bonus) / 100, bonus: bonus / 100, raw: raw / 100, capped: raw > bonus }
}

/** 고른 조건(abilities)으로 이 은행에서 채울 수 있는 우대조건 id 모음 */
export function matchConditions(bank, abilities, { mainBank, joined, overrides = {}, ignoreRequires = false }) {
  const has = (n) => {
    if (n === 'event') return false // 가입 시점마다 달라서 직접 체크할 때만 더함
    if (n === 'first' && bank.id === mainBank) return false // 주거래 은행은 첫 거래가 아님
    if (n === 'card') return abilities.has('card') || abilities.has('cardHeavy')
    return abilities.has(n)
  }
  return new Set(
    bank.conditions
      .filter((x) => isOpen(x, joined))
      .filter((x) => x.auto || (overrides[x.id] ?? ((x.any ? x.needs.some(has) : x.needs.every(has)) && (ignoreRequires || (x.requires ?? []).every(has)))))
      .map((x) => x.id),
  )
}

/** 모든 조건을 채웠을 때의 금리. cardFree면 카드로만 채울 수 있는 조건은 뺌 */
export function bestYouthRate(bank, { joined, cardFree = false }) {
  const isCard = (x) => x.needs.some((n) => n === 'card' || n === 'cardHeavy') && !x.cardAlternative
  return youthRate(bank, new Set(bank.conditions.filter((x) => isOpen(x, joined) && !(cardFree && isCard(x))).map((x) => x.id))).rate
}

/** 군적금: 가입 기간(개월)에 맞는 기본금리 */
export const militaryBase = (bank, terms, months) => bank.baseRates[terms.findLastIndex((t) => months >= t.from)]

const usable = (x, months, amount) => months >= (x.minMonths ?? 0) && (amount == null || amount >= (x.needsAmount ?? 0))

/** 군적금 예상 금리. special(취약계층)은 따로 골랐을 때만 더함 */
export function militaryRate(bank, terms, { months, amount = null, categories, special = false }) {
  const base = militaryBase(bank, terms, months)
  const sum = bank.conditions.filter((x) => usable(x, months, amount) && (!categories || categories.has(x.category))).reduce((a, x) => a + c(x.rate), 0)
  const general = Math.min(sum, bank.generalCap != null ? c(bank.generalCap) : Infinity)
  const extra = special && bank.special && usable(bank.special, months, amount) ? c(bank.special.rate) : 0
  return { base, general: general / 100, special: extra / 100, rate: (c(base) + general + extra) / 100 }
}

/** 군적금 만기 금액 (만원 단위 입력). accounts = [{ amount, rate }] */
export function militaryPayout(accounts, months, matchRate) {
  const principal = accounts.reduce((a, x) => a + x.amount * months, 0)
  const interest = accounts.reduce((a, x) => a + ((x.amount * x.rate) / 100 / 12) * ((months * (months + 1)) / 2), 0)
  const matching = (principal * matchRate) / 100
  const monthly = accounts.reduce((a, x) => a + x.amount, 0)
  const averageRate = monthly ? accounts.reduce((a, x) => a + x.amount * x.rate, 0) / monthly : 0
  return { principal, interest, matching, total: principal + interest + matching, monthly, averageRate }
}

/** 한 사람이 한 은행에서만 채울 수 있는 우대조건 (청약통장은 전 금융기관 1인 1계좌, 급여계좌는 한 곳으로 봄) */
export const ONE_BANK_ONLY = ['salary', 'housing']

/**
 * 군적금 은행 조합의 예상 금리. picks = [{ bank, amount }]
 * 급여이체·주택청약 우대는 이자가 더 많아지는 은행 한 곳에만 적용
 */
export function militaryCombo(picks, terms, { months, categories, special }) {
  const shared = ONE_BANK_ONLY.filter((x) => categories.has(x))
  let best = null
  for (let mask = 0; mask < picks.length ** shared.length; mask++) {
    const accounts = picks.map(({ bank, amount }, i) => {
      const mine = new Set([...categories].filter((x) => !shared.includes(x) || Math.floor(mask / picks.length ** shared.indexOf(x)) % picks.length === i))
      return { bank, amount, categories: mine, ...militaryRate(bank, terms, { months, amount, categories: mine, special }) }
    })
    const score = accounts.reduce((a, x) => a + x.amount * c(x.rate), 0)
    if (!best || score > best.score) best = { score, accounts }
  }
  return best.accounts
}

/** 모든 은행 두 곳 조합 중 평균 금리가 가장 높은 조합 (30만 원 + 25만 원) */
export function bestMilitaryPair(banks, terms, amounts, options) {
  let best = null
  for (const a of banks) for (const b of banks) {
    if (a === b) continue
    const accounts = militaryCombo([{ bank: a, amount: amounts[0] }, { bank: b, amount: amounts[1] }], terms, options)
    const score = accounts.reduce((s, x) => s + x.amount * c(x.rate), 0)
    if (!best || score > best.score) best = { score, ids: [a.id, b.id] }
  }
  return best.ids
}
