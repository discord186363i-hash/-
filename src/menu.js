// 상위 메뉴는 이 두 개뿐이고, 세부 기능은 모두 하위 탭으로만 둠
export const MENU = [
  {
    id: 'youth',
    label: '청년미래적금',
    title: '청년미래적금',
    tabs: [{ id: 'calc', label: '만기 시뮬레이터' }, { id: 'banks', label: '은행별 금리·우대조건 상세' }],
  },
  {
    id: 'army',
    label: '군적금',
    title: '군적금 (장병내일준비적금)',
    tabs: [{ id: 'banks', label: '은행별 금리·우대조건 상세' }, { id: 'calc', label: '복무기간·2곳 조합 계산' }],
  },
]
