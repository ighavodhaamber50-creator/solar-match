// Turns any API error into a short, friendly message. Never shows raw JSON.

function humanize(key) {
  const text = key.replace(/_/g, ' ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

// The API sends {"field": ["message"]} or {"detail": "message"}. Flatten either into text.
function flatten(data) {
  if (!data) return ''
  if (typeof data === 'string') return data.length < 300 && !data.includes('<') ? data : ''
  if (Array.isArray(data)) return data.map(flatten).filter(Boolean).join(' ')
  if (typeof data === 'object') {
    return Object.entries(data)
      .map(([key, value]) => {
        if (key === 'code') return ''
        const message = flatten(value)
        if (!message) return ''
        return key === 'detail' || key === 'non_field_errors' ? message : `${humanize(key)}: ${message}`
      })
      .filter(Boolean)
      .join(' ')
  }
  return ''
}

export function getErrorMessage(error) {
  if (!error?.isAxiosError) return error?.message || 'Something went wrong. Please try again.'

  if (!error.response) {
    if (error.code === 'ECONNABORTED') {
      return 'The server is taking a while to wake up. Please try again in a moment.'
    }
    return "We can't reach the server. Check your internet connection and try again."
  }

  const { status, data } = error.response
  if (status === 429) return 'Too many attempts, please try again in a minute.'
  if (status >= 500) return 'Something went wrong on our side. Please try again shortly.'
  if (status === 404) return "We couldn't find what you were looking for."
  if (status === 403) return flatten(data) || "You don't have permission to do that."
  if (status === 401) return flatten(data) || 'Please sign in to continue.'
  return flatten(data) || 'Please check the form and try again.'
}

// For forms: { email: "Enter a valid email.", password: "..." } so each message
// can sit under its own input. Returns {} when there are no field errors.
export function getFieldErrors(error) {
  const data = error?.response?.data
  if (error?.response?.status !== 400 || !data || typeof data !== 'object' || Array.isArray(data)) return {}
  const fields = {}
  Object.entries(data).forEach(([key, value]) => {
    if (key === 'detail' || key === 'code') return
    const message = flatten(value)
    if (message) fields[key] = message
  })
  return fields
}

// Login returns 403 with code "email_not_verified" when the password is right
// but the email has not been verified yet.
export function isEmailNotVerified(error) {
  return error?.response?.status === 403 && error.response.data?.code === 'email_not_verified'
}
