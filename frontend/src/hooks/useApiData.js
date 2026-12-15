import { useCallback, useEffect, useState } from 'react'

// Loads data from the API and tracks loading / error state.
// `loader` returns a Promise. Pass `deps` (e.g. [memberId]) to reload when they change,
// and call `reload()` to fetch again (e.g. a Refresh button).
export function useApiData(loader, deps = []) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(true)
  const [reloadCount, setReloadCount] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)

    loader()
      .then((result) => {
        if (!cancelled) setData(result)
      })
      .catch((err) => {
        // Keep the previous data on screen if a refresh fails
        if (!cancelled) setError(err)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
    // The loader may be an inline function; reloading is driven by deps and reloadCount only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadCount, ...deps])

  const reload = useCallback(() => setReloadCount((count) => count + 1), [])

  return { data, error, loading, reload, setData }
}
