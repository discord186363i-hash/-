// 가입 유형 간단 체크. 실제 판정은 서민금융진흥원 심사로 결정됨.
const within = (bands, id, limit) => {
  const max = bands.find((b) => b.id === id).max
  return max !== null && max <= limit
}

/** 반환: { type: 유형 id 또는 null, level: 'likely' | 'check' | 'no', reasons: string[] } */
export function checkEligibility(a, basis, rules) {
  const { limits2026: L, incomeBands, salesBands, householdBands } = rules
  const countedAge = a.age - Math.min(a.military, rules.militaryMaxYears)
  const no = (r) => ({ type: null, level: 'no', reasons: [r] })

  if (a.age < rules.ageMin) return no(`만 ${rules.ageMin}세부터 가입할 수 있어요.`)
  if (countedAge > rules.ageMax)
    return no(`병역기간을 빼도 만 ${countedAge}세라 나이 기준(만 ${rules.ageMax}세 이하)을 넘어요.`)
  if (a.financialTax) return no('최근 3년 중 한 번이라도 금융소득종합과세 대상이면 가입할 수 없어요.')

  const owner = a.job === 'owner'
  const sme = a.job === 'sme'
  const income = (limit) => within(incomeBands, a.income, limit)
  const sales = (limit) => within(salesBands, a.sales, limit)
  const house = (limit) => within(householdBands, a.household, limit)
  const hasIncome = owner || a.income !== 'none'

  const preferred =
    (owner && sales(L.preferredSales) && house(L.preferredHousehold)) ||
    (sme && hasIncome && !a.newHire && income(L.smeWorkerIncome) && house(L.preferredHousehold)) ||
    (sme && hasIncome && a.newHire && income(L.smeNewIncome) && house(L.household))

  if (basis === '2026') {
    if (!hasIncome) return no('2026년 기준은 전년도 소득이 확인되어야 해요.')
    if (!house(L.household)) return no('2026년 기준은 가구소득이 중위소득 200% 이하여야 해요.')
    if (preferred) return { type: 'preferred', level: 'likely', reasons: ['중소기업·소상공인 우대 기준에 들어가요.'] }
    if (owner) {
      if (sales(L.generalSales)) return { type: 'general', level: 'likely', reasons: ['연매출 3억 원 이하 소상공인 기준에 들어가요.'] }
      return { type: 'general', level: 'check', reasons: ['연매출이 3억 원을 넘으면 종합소득 기준으로 심사받아요.'] }
    }
    if (income(L.generalIncome)) return { type: 'general', level: 'likely', reasons: ['총급여 6,000만 원 이하 기준에 들어가요.'] }
    if (income(L.taxonlyIncome)) return { type: 'taxonly', level: 'likely', reasons: ['총급여 6,000만~7,500만 원은 기여금 없이 비과세만 받아요.'] }
    return no('2026년 기준은 총급여 7,500만 원 이하여야 해요.')
  }

  if (sme && a.region === 'local')
    return {
      type: 'local',
      level: preferred ? 'likely' : 'check',
      reasons: [
        '비수도권 중소기업 재직자예요.',
        '소득·재직기간 같은 25% 세부 요건은 아직 공고되지 않았어요.',
        ...(preferred ? [] : ['2026년 우대형 소득 기준은 넘어서, 해당하지 않으면 일반형(6%)이 될 수 있어요.']),
      ],
    }
  if (preferred)
    return { type: 'preferred', level: 'likely', reasons: ['2026년 우대형 기준에 들어가요. 2027년 세부 요건은 공고를 확인하세요.'] }
  return {
    type: 'general',
    level: hasIncome ? 'likely' : 'check',
    reasons: hasIncome
      ? ['2027년부터 일반형은 소득요건이 없어져요.']
      : ['소득요건은 폐지되지만, 소득이 전혀 없는 경우의 심사 방법은 3차 공고를 확인하세요.'],
  }
}
