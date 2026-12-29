// Where each role lands after logging in.
export const homeForRole = (role) => ({ customer: '/customer', installer: '/installer', admin: '/admin' })[role] || '/'
