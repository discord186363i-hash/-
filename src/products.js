// 두 적금을 같은 모양으로 다루는 공통 목록
import youthData from './data/banksYouthFuture.json'
import armyData from './data/banksMilitary.json'

export const PRODUCTS = {
  youth: { id: 'youth', label: '청년미래적금', tag: '청년미래', data: youthData },
  army: { id: 'army', label: '군적금', full: '군적금 (장병내일준비적금)', tag: '군적금', data: armyData },
}
export const FILTERS = [{ id: 'all', label: '전체' }, { id: 'youth', label: '청년미래적금' }, { id: 'army', label: '군적금' }]
/** 은행 목록. key 예: "army:kb" */
export const CATALOG = Object.values(PRODUCTS).flatMap((p) => p.data.banks.map((bank) => ({ key: `${p.id}:${bank.id}`, product: p.id, tag: p.tag, bank })))
export const findEntry = (key) => CATALOG.find((e) => e.key === key)
