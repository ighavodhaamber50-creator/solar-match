// Where the login tokens live.
//
// ACCESS token (30 minutes): kept only in a normal JavaScript variable, so it is never
// written to disk. It is lost on a page reload, but the refresh token gets a new one.
//
// REFRESH token (7 days): kept in sessionStorage so a page reload does not log you out.
// Closing the tab clears it. Trade-off: any script running on the page could read
// sessionStorage if the site ever had an XSS bug. localStorage would be worse (it
// survives forever) and httpOnly cookies would be safer, but this API does not offer them.

const REFRESH_KEY = 'solarmatch_refresh'

let accessToken = null

export const getAccessToken = () => accessToken

export function getRefreshToken() {
  try {
    return sessionStorage.getItem(REFRESH_KEY)
  } catch {
    return null
  }
}

// Pass whatever the API returned: { access, refresh }. Either part may be missing.
export function setTokens({ access, refresh } = {}) {
  if (access) accessToken = access
  if (refresh) {
    try {
      sessionStorage.setItem(REFRESH_KEY, refresh)
    } catch {
      // storage blocked (private mode): the user will simply need to log in again after a reload
    }
  }
}

export function clearTokens() {
  accessToken = null
  try {
    sessionStorage.removeItem(REFRESH_KEY)
  } catch {
    // nothing to clear
  }
}
