import api from './client'

// Update your own name or phone number. Email and role cannot be changed.
export const updateProfile = (fields) => api.patch('/auth/me/', fields).then((r) => r.data)

// quotation_id must be a quotation YOU accepted. rating is 1 to 5.
export const createReview = (payload) => api.post('/reviews/', payload).then((r) => r.data)

// reason: spam | fraud | abuse | poor_work | other
export const createReport = (payload) => api.post('/reports/', payload).then((r) => r.data)
export const listMyReports = () => api.get('/reports/').then((r) => (Array.isArray(r.data) ? r.data : r.data.results || []))
