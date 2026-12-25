export const won = (v) => `${Math.round(v).toLocaleString('ko-KR')}원`
export const manwon = (v) => `${Math.round(v / 10000).toLocaleString('ko-KR')}만 원`
export const pct = (v) => `${v.toFixed(1)}%`
