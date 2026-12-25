// 저장한 군적금 조합 (최대 5개). 이 기기의 브라우저 저장소에만 보관하고 어디로도 보내지 않음
export const MAX_COMBOS = 5
export const STORAGE_KEY = 'savings.army-combos.v1'

const valid = (c) => c && typeof c.id === 'string' && typeof c.name === 'string' && Number.isFinite(c.total) && Number.isFinite(c.interest) && Number.isFinite(c.months)
  && Array.isArray(c.banks) && c.banks.length > 0 && c.banks.every((b) => b.id && b.name && Number.isFinite(b.amount) && Number.isFinite(b.rate)) && Array.isArray(c.conditions) && c.army && Array.isArray(c.army.on)

/** 저장소가 막혀 있거나 내용이 깨졌어도 화면은 정상 동작하게 함 */
export function loadCombos(storage) {
  try {
    const list = JSON.parse(storage.getItem(STORAGE_KEY))
    return Array.isArray(list) ? list.filter(valid).slice(0, MAX_COMBOS) : []
  } catch {
    return []
  }
}
export function storeCombos(storage, list) {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(list))
    return true
  } catch {
    return false
  }
}

/** 5개가 차 있으면 추가하지 않고 ok: false */
export const addCombo = (list, item) => (list.length >= MAX_COMBOS ? { ok: false, list } : { ok: true, list: [...list, item] })
export const replaceCombo = (list, id, item) => list.map((c) => (c.id === id ? { ...item, id } : c))
export const removeCombo = (list, id) => list.filter((c) => c.id !== id)
export const renameCombo = (list, id, name) => list.map((c) => (c.id === id ? { ...c, name: name.trim() || c.name } : c))

/** 수령액이 많은 순으로 줄 세우고, 기준 조합·최저 조합과의 차이를 계산. baseId가 없으면 1위가 기준 */
export function compareCombos(list, baseId) {
  const rows = [...list].sort((a, b) => b.total - a.total)
  const base = rows.find((c) => c.id === baseId) ?? rows[0]
  const min = rows.at(-1)
  return {
    base,
    mixedMonths: new Set(rows.map((c) => c.months)).size > 1,
    maxGain: rows.length ? rows[0].total - min.total : 0,
    rows: rows.map((c, i) => ({ ...c, rank: rows.findIndex((o) => o.total === c.total) + 1, isBase: c === base, diff: c.total - base.total, gain: c.total - min.total, last: i === rows.length - 1 })),
  }
}
