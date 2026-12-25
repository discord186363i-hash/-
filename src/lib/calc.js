// 청년미래적금 계산 엔진 (금액 단위: 원, 금리·매칭비율 단위: %)
//
// - 회차별 납입액 배열(payments)로 계산. payments[0]이 1회차, 길이는 만기 개월 수(36)
// - 매월 초에 넣고 만기까지 그대로 둔다고 가정. 단리
//   k회차에 넣은 돈에는 만기까지 (만기 - k + 1)개월치 이자가 붙음
// - 납입금에는 선택한 금리, 정부기여금에는 기본금리를 적용
//   (기여금 금리는 금융위 공식 예시 금액에서 역산한 가정. scripts/verify.mjs 참고)

/** 균등 납입: months개월 동안 monthly원, 나머지는 0원 */
export const uniformPayments = (monthly, months, term) => Array.from({ length: term }, (_, i) => (i < months ? monthly : 0))

const sum = (arr) => arr.reduce((a, b) => a + b, 0)

/** Σ(회차별 납입액 × 만기까지 남은 개월 수) */
export const weightedMonths = (payments) => sum(payments.map((p, i) => p * (payments.length - i)))

export function simulate({ payments, rate, matchRate, baseRate, taxRate }) {
  const principal = sum(payments)
  const contribution = (principal * matchRate) / 100
  const weighted = weightedMonths(payments)
  const interest = (weighted * (rate + (matchRate / 100) * baseRate)) / 100 / 12
  return {
    principal,
    contribution,
    interest,
    total: principal + contribution + interest,
    equivalentRate: equivalentRate({ gain: contribution + interest, weighted, taxRate }),
  }
}

/** 15.4%를 떼는 일반 단리 적금으로 같은 돈(gain)을 벌려면 필요한 연 금리(%) */
export const equivalentRate = ({ gain, weighted, taxRate }) => (weighted ? (gain / ((weighted / 12) * (1 - taxRate))) * 100 : 0)

/** 일반 과세 단리 적금의 세후 이자 (검산용) */
export const taxedInterest = ({ weighted, rate, taxRate }) => ((weighted * rate) / 100 / 12) * (1 - taxRate)

/** 0개월~만기까지 매월 말 기준 누적 금액 */
export function timeline({ payments, rate, matchRate, baseRate }) {
  const rows = [{ month: 0, principal: 0, contribution: 0, interest: 0, total: 0 }]
  let principal = 0
  let interest = 0
  payments.forEach((p, i) => {
    principal += p
    const contribution = (principal * matchRate) / 100
    interest += (principal * rate + contribution * baseRate) / 100 / 12
    rows.push({ month: i + 1, principal, contribution, interest, total: principal + contribution + interest })
  })
  return rows
}
