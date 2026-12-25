// 청년미래적금 계산 엔진 (금액 단위: 원, 금리·매칭비율 단위: %)
//
// - 매월 초 같은 금액을 `months`개월 동안 넣고, 만기(termMonths)까지 그대로 둔다고 가정
// - 단리. k번째 달에 넣은 돈에는 만기까지 (termMonths - k + 1)개월치 이자가 붙음
// - 납입금에는 선택한 금리, 정부기여금에는 기본금리를 적용
//   (기여금 금리는 금융위 공식 예시 금액에서 역산한 가정. scripts/verify.mjs 참고)

/** 각 납입분이 만기까지 머무는 개월 수의 합 */
export function depositMonths(months, term) {
  let sum = 0
  for (let k = 1; k <= months; k++) sum += term - k + 1
  return sum
}

export function simulate({ monthly, months, rate, matchRate, term, baseRate, taxRate }) {
  const principal = monthly * months
  const matchMonthly = (monthly * matchRate) / 100
  const contribution = matchMonthly * months
  const dm = depositMonths(months, term)
  const interest = ((monthly * rate + matchMonthly * baseRate) / 100 / 12) * dm
  const total = principal + contribution + interest
  return {
    principal,
    matchMonthly,
    contribution,
    interest,
    total,
    equivalentRate: equivalentRate({ gain: contribution + interest, monthly, dm, taxRate }),
  }
}

/** 15.4%를 떼는 일반 단리 적금으로 같은 돈(gain)을 벌려면 필요한 연 금리(%) */
export function equivalentRate({ gain, monthly, dm, taxRate }) {
  return (gain / (((monthly * dm) / 12) * (1 - taxRate))) * 100
}

/** 일반 과세 단리 적금의 세후 이자 (검산용) */
export function taxedInterest({ monthly, dm, rate, taxRate }) {
  return ((monthly * rate) / 100 / 12) * dm * (1 - taxRate)
}

/** 0개월~만기까지 매월 말 기준 누적 금액 */
export function timeline({ monthly, months, rate, matchRate, term, baseRate }) {
  const matchMonthly = (monthly * matchRate) / 100
  const rows = [{ month: 0, principal: 0, contribution: 0, interest: 0, total: 0 }]
  let interest = 0
  for (let m = 1; m <= term; m++) {
    const paid = Math.min(m, months)
    const principal = monthly * paid
    const contribution = matchMonthly * paid
    interest += (principal * rate + contribution * baseRate) / 100 / 12
    rows.push({ month: m, principal, contribution, interest, total: principal + contribution + interest })
  }
  return rows
}
