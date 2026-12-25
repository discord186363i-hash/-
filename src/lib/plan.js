// 구간별 납입 계획 (금액 단위: 원)
// plan = { segments: [{ months, amount }], last: { mode: 'direct' | 'target', amount, target } }
// segments는 앞쪽 구간들. 마지막 구간의 개월 수는 항상 '만기 - 앞 구간 합계'로 자동 계산됨

export const usedMonths = (segments) => segments.reduce((a, s) => a + s.months, 0)

/** i번째 구간에 넣을 수 있는 최대 개월 수 (마지막 구간에 최소 1개월은 남김) */
export const maxMonthsFor = (segments, i, term) => term - 1 - usedMonths(segments.filter((_, j) => j !== i))

export function resolvePlan(plan, term, cap) {
  const used = usedMonths(plan.segments)
  if (used > term - 1) throw new Error(`앞 구간 합계는 ${term - 1}개월을 넘을 수 없어요`)
  const months = term - used
  const paid = plan.segments.reduce((a, s) => a + s.months * s.amount, 0)

  let amount = plan.last.amount
  let target = null
  if (plan.last.mode === 'target') {
    const remaining = Math.max(0, plan.last.target - paid)
    const needed = Math.ceil(remaining / months / 1000) * 1000 // 천 원 단위로 올림
    const exceeds = needed > cap
    amount = exceeds ? cap : needed
    const maxPrincipal = paid + cap * months
    target = { needed, exceeds, maxPrincipal, shortage: Math.max(0, plan.last.target - maxPrincipal), alreadyMet: remaining === 0 }
  }

  let start = 1
  const rows = [...plan.segments, { months, amount, auto: true }].map((s) => {
    const row = { ...s, start, end: start + s.months - 1 }
    start += s.months
    return row
  })
  const payments = rows.flatMap((r) => Array(r.months).fill(r.amount))
  return { rows, payments, target, unused: cap * term - payments.reduce((a, b) => a + b, 0) }
}
