import api from './client'

// Solar needs assessment. The server calculates every result number.
export const createAssessment = (payload) => api.post('/assessments/', payload).then((r) => r.data)
export const listAssessments = (page = 1) => api.get('/assessments/', { params: { page } }).then((r) => r.data)

// Quotation requests
export const createRequest = (payload) => api.post('/quotations/requests/', payload).then((r) => r.data)
export const listRequests = (page = 1) => api.get('/quotations/requests/', { params: { page } }).then((r) => r.data)
export const getRequest = (id) => api.get(`/quotations/requests/${id}/`).then((r) => r.data)

// id is the QUOTATION id here, not the request id. Returns the updated request.
export const acceptQuotation = (id) => api.post(`/quotations/${id}/accept/`).then((r) => r.data)
