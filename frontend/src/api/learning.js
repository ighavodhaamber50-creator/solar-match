import api from './client'
import { cleanParams } from './params'

// Published articles. params: { category, q, page }
export const listArticles = (params = {}) => api.get('/learning/', { params: cleanParams(params) }).then((r) => r.data)

export const getCategories = () => api.get('/learning/categories/').then((r) => r.data)

export const getArticle = (slug) => api.get(`/learning/${slug}/`).then((r) => r.data)
