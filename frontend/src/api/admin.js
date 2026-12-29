import api from './client'
import { cleanParams } from './params'

// Platform statistics for the dashboard
export const getStats = () => api.get('/admin-panel/stats/').then((r) => r.data)

// Installer applications. params: { status: 'pending' | 'approved' | 'rejected', page }
export const listApplications = (params = {}) => api.get('/installers/admin/', { params: cleanParams(params) }).then((r) => r.data)
// payload: { status: 'approved' } or { status: 'rejected', reason: '...' } (reason is required when rejecting)
export const verifyInstaller = (id, payload) => api.post(`/installers/admin/${id}/verify/`, payload).then((r) => r.data)

// Users. params: { q, role, is_active: 'true' | 'false', page }
export const listUsers = (params = {}) => api.get('/admin-panel/users/', { params: cleanParams(params) }).then((r) => r.data)
export const setUserActive = (id, isActive) => api.post(`/admin-panel/users/${id}/active/`, { is_active: isActive }).then((r) => r.data)
export const verifyUserEmail = (id) => api.post(`/admin-panel/users/${id}/verify-email/`).then((r) => r.data)
