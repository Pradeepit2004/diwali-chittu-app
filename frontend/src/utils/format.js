// Display helpers shared by all screens

const rupeeFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

const rupeeDecimalFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

// 390000 -> "₹3,90,000" (Indian digit grouping in both languages)
export function formatRupees(value) {
  return rupeeFormatter.format(Number(value) || 0)
}

// Keeps whole rupees clean ("₹10,000") and shows paise only when non-zero ("₹82.50")
export function formatMoney(value) {
  const num = Number(value) || 0
  return Math.abs(num - Math.round(num)) < 0.005
    ? rupeeFormatter.format(Math.round(num))
    : rupeeDecimalFormatter.format(num)
}

// 2.00 -> "2%", 1.50 -> "1.5%", 1.25 -> "1.25%"
export function formatRate(value) {
  const num = Number(value) || 0
  return `${Number(num.toFixed(2))}%`
}

// 25.5 -> "25.5%"
export function formatPercent(value) {
  const number = Number(value) || 0
  return `${Number.isInteger(number) ? number : number.toFixed(1)}%`
}

// "2026-12-07" -> "7 December 2026" (or the Tamil month name)
export function formatDate(isoDate, lang) {
  if (!isoDate) {
    return ''
  }
  const [year, month, day] = String(isoDate).split('-').map(Number)
  const date = new Date(year, month - 1, day)
  return date.toLocaleDateString(lang === 'TA' ? 'ta-IN' : 'en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

// Shows the Tamil name when Tamil is selected and one was saved
export function displayName(member, lang) {
  if (lang === 'TA' && member?.tamilName) {
    return member.tamilName
  }
  return member?.name || ''
}

// Today's date as "yyyy-MM-dd" in the device's time zone (for date inputs)
export function todayIso() {
  const now = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}
