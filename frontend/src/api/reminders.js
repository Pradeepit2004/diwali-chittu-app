import { apiRequest } from './client.js'

// List active members with pre-filled EN/TA WhatsApp links for a week (defaults to current week)
export function fetchWeekReminders(week) {
  const query = week ? `?week=${encodeURIComponent(week)}` : ''
  return apiRequest(`/reminders${query}`)
}

// Log a SENT reminder in MySQL notification_logs when the admin taps "Send on WhatsApp"
export function logReminderSent({ memberId, weekNumber, message }) {
  return apiRequest('/reminders/log', {
    method: 'POST',
    body: { memberId, weekNumber, message },
  })
}

// View logged reminders from notification_logs (optionally filtered by week)
export function fetchReminderLogs(week) {
  const query = week ? `?week=${encodeURIComponent(week)}` : ''
  return apiRequest(`/reminders/logs${query}`)
}
