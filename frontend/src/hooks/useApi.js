import { useCallback, useEffect, useState } from 'react'
import { getErrorMessage } from '../api/errors'

// Runs an API call when the page opens, and again whenever anything in `deps` changes.
// Returns { data, loading, error, reload } so every page handles the three states the same way.
//
//   const { data, loading, error, reload } = useApi(() => getInstaller(id), [id])
//
// deps must be simple values (text, numbers, true/false). While a new request is running,
// `data` keeps showing the previous answer, so pages do not flash empty.
export function useApi(request, deps = []) {
  const [attempt, setAttempt] = useState(0)
  const key = JSON.stringify([...deps, attempt]) // identifies "this exact request"
  const [result, setResult] = useState({ key: null, data: null, error: '' })

  useEffect(() => {
    let cancelled = false // ignore answers that arrive after we have moved on
    request()
      .then((data) => {
        if (!cancelled) setResult({ key, data, error: '' })
      })
      .catch((err) => {
        if (!cancelled) setResult({ key, data: null, error: getErrorMessage(err) })
      })
    return () => {
      cancelled = true
    }
    // `request` is a new function on every render, so the request is identified by `key` instead.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const loading = result.key !== key // true until the answer for the current key arrives
  const reload = useCallback(() => setAttempt((n) => n + 1), [])
  return { data: result.data, loading, error: loading ? '' : result.error, reload }
}
