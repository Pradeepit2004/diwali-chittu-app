import { formatDate, formatMoney } from './format.js'

// Build an official WhatsApp click-to-chat URL (works on Android WhatsApp & WhatsApp Web)
export function buildWhatsAppUrl(phoneNumber, message) {
  const digits = String(phoneNumber || '').replace(/[^0-9]/g, '')
  return `https://wa.me/${digits}?text=${encodeURIComponent(message || '')}`
}

// Build a bilingual (EN / TA) loan balance reminder message in the member's preferred language
export function buildLoanReminderMessage(loan) {
  const isTamil = loan?.memberPreferredLanguage === 'TA'
  const remaining = formatMoney(loan?.remainingPrincipal)
  const interestDue = formatMoney(loan?.interestDueUpToDate)
  const totalToday = formatMoney(loan?.totalPayableUpToDate)
  const dueDate = formatDate(loan?.dueDate, isTamil ? 'TA' : 'EN')

  if (isTamil) {
    const name = loan?.memberTamilName?.trim() ? loan.memberTamilName.trim() : loan?.memberName || ''
    return [
      `வணக்கம் ${name}, தீபாவளி சிட்டு கடன் நினைவூட்டல்.`,
      `மீதமுள்ள அசல்: ${remaining}`,
      `இன்று வரை நிலுவை வட்டி: ${interestDue}`,
      `இன்று செலுத்த வேண்டிய மொத்தம்: ${totalToday}`,
      `முடியும் தேதி: ${dueDate}`,
      'நன்றி!',
    ].join('\n')
  }

  return [
    `Hello ${loan?.memberName || ''}, Diwali Chittu loan reminder.`,
    `Remaining principal: ${remaining}`,
    `Interest due today: ${interestDue}`,
    `Total payable today: ${totalToday}`,
    `Due date: ${dueDate}`,
    'Thank you!',
  ].join('\n')
}

// Format LocalDateTime ("2026-12-15T09:05:12") for reminder badges & history logs
export function formatDateTime(isoDateTime, lang) {
  if (!isoDateTime) {
    return ''
  }
  const date = new Date(isoDateTime)
  if (Number.isNaN(date.getTime())) {
    return String(isoDateTime)
  }
  return date.toLocaleString(lang === 'TA' ? 'ta-IN' : 'en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  })
}
