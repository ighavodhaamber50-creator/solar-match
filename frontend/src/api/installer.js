import api from './client'
import { cleanParams } from './params'

// null means "this installer has not created a profile yet" (the API answers 404 in that case).
export const getMyProfile = () =>
  api.get('/installers/me/').then((r) => r.data).catch((err) => {
    if (err.response?.status === 404) return null
    throw err
  })
export const createMyProfile = (payload) => api.post('/installers/me/', payload).then((r) => r.data)
export const updateMyProfile = (payload) => api.patch('/installers/me/', payload).then((r) => r.data)

// Services (the API may send a plain list or a paginated one, so both are handled)
export const listMyServices = () =>
  api.get('/installers/me/services/').then((r) => (Array.isArray(r.data) ? r.data : r.data.results || []))
export const createService = (payload) => api.post('/installers/me/services/', payload).then((r) => r.data)
export const updateService = (id, payload) => api.patch(`/installers/me/services/${id}/`, payload).then((r) => r.data)
export const deleteService = (id) => api.delete(`/installers/me/services/${id}/`)

// Used from part 6B (inbox and quotations). Approved installers only: others get 403.
export const listInbox = (params = {}) => api.get('/quotations/inbox/', { params: cleanParams(params) }).then((r) => r.data)
export const sendQuote = (requestId, payload) => api.post(`/quotations/inbox/${requestId}/quote/`, payload).then((r) => r.data)
export const listMyQuotations = (page = 1) => api.get('/quotations/mine/', { params: { page } }).then((r) => r.data)
