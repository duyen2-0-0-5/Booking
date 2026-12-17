const vnd = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 })

/** 120000 => "120.000 ₫" */
export const formatVnd = (n: number) => vnd.format(n)

/** 90 => "1 giờ 30 phút" */
export function formatDuration(min: number): string {
  const h = Math.floor(min / 60)
  const m = min % 60
  if (!h) return `${m} phút`
  return m ? `${h} giờ ${m} phút` : `${h} giờ`
}

const compact = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 })

/** Rút gọn cho trục biểu đồ: 1500000 => "1,5 tr", 500000 => "500 k" */
export const formatVndCompact = (n: number) => (n >= 1e6 ? `${compact.format(n / 1e6)} tr` : n >= 1000 ? `${compact.format(n / 1000)} k` : compact.format(n))

export const formatPercent = (rate: number) => `${compact.format(rate * 100)}%`
