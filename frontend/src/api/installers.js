import api from './client'
import { cleanParams } from './params'

// Public directory. params: { q, state, city, service, page }
export const listInstallers = (params = {}) => api.get('/installers/', { params: cleanParams(params) }).then((r) => r.data)

export const getInstaller = (id) => api.get(`/installers/${id}/`).then((r) => r.data)

// Visible reviews for one installer, plus { average_rating, review_count }
export const listInstallerReviews = (id, page = 1) => api.get(`/reviews/installers/${id}/`, { params: { page } }).then((r) => r.data)
