import { useCallback, useEffect, useMemo, useState } from 'react'
import { Outlet } from 'react-router-dom'
import { InstallerContext } from './installer-context'
import { getMyProfile } from '../api/installer'
import { getErrorMessage } from '../api/errors'

// Loads the installer's own profile once, so every installer page knows the approval status.
export function InstallerProvider() {
  const [state, setState] = useState({ profile: null, loading: true, error: '' })

  const load = useCallback(
    () =>
      getMyProfile()
        .then((profile) => setState({ profile, loading: false, error: '' }))
        .catch((err) => setState({ profile: null, loading: false, error: getErrorMessage(err) })),
    [],
  )

  useEffect(() => {
    load()
  }, [load])

  const setProfile = useCallback((profile) => setState({ profile, loading: false, error: '' }), [])
  const value = useMemo(() => ({ ...state, reload: load, setProfile }), [state, load, setProfile])

  return (
    <InstallerContext.Provider value={value}>
      <Outlet />
    </InstallerContext.Provider>
  )
}
