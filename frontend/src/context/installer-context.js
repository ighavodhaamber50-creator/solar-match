import { createContext, useContext } from 'react'

export const InstallerContext = createContext(null)

// const { profile, loading, error, reload, setProfile } = useInstaller()
// profile is null when the installer has not created one yet.
export function useInstaller() {
  const value = useContext(InstallerContext)
  if (!value) throw new Error('useInstaller must be used inside <InstallerProvider>')
  return value
}
