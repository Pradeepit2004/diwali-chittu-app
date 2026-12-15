// Converts an ApiError into a message in the current language.
// Backend messages (e.g. "Week 3 is already paid…") are shown as-is.
export function errorMessage(error, t) {
  if (!error) {
    return ''
  }
  if (error.status === 0) {
    return t('errors.network')
  }
  if (error.status >= 500) {
    return t('errors.server')
  }
  return error.message || t('errors.server')
}
