import api from './client'
import { cleanParams } from './params'

// Reviews. params: { status: 'visible' | 'hidden', page }
export const listReviewsAdmin = (params = {}) => api.get('/reviews/admin/', { params: cleanParams(params) }).then((r) => r.data)
// payload: { status: 'hidden', note: '...' } (note required when hiding) or { status: 'visible' }
export const moderateReview = (id, payload) => api.post(`/reviews/admin/${id}/moderate/`, payload).then((r) => r.data)

// Reports. params: { status: 'open' | 'actioned' | 'dismissed', page }
export const listReportsAdmin = (params = {}) => api.get('/reports/admin/', { params: cleanParams(params) }).then((r) => r.data)
// payload: { status: 'actioned' | 'dismissed', note } (note required). A report can be resolved once.
export const resolveReport = (id, payload) => api.post(`/reports/admin/${id}/resolve/`, payload).then((r) => r.data)

// Learning articles, drafts included. params: { published: 'true' | 'false', page }
export const listArticlesAdmin = (params = {}) => api.get('/learning/admin/', { params: cleanParams(params) }).then((r) => r.data)
export const getArticleAdmin = (id) => api.get(`/learning/admin/${id}/`).then((r) => r.data)
export const createArticle = (payload) => api.post('/learning/admin/', payload).then((r) => r.data)
export const updateArticle = (id, payload) => api.patch(`/learning/admin/${id}/`, payload).then((r) => r.data)
export const deleteArticle = (id) => api.delete(`/learning/admin/${id}/`)
