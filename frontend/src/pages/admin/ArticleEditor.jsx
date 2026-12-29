import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Alert from '../../components/ui/Alert'
import Button from '../../components/ui/Button'
import ErrorState from '../../components/ui/ErrorState'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import Spinner from '../../components/ui/Spinner'
import Textarea from '../../components/ui/Textarea'
import { useApi } from '../../hooks/useApi'
import { usePageTitle } from '../../hooks/usePageTitle'
import { createArticle, getArticleAdmin, updateArticle } from '../../api/adminContent'
import { getCategories } from '../../api/learning'
import { getErrorMessage, getFieldErrors } from '../../api/errors'

function ArticleForm({ article, categories }) {
  const navigate = useNavigate()
  const editing = Boolean(article)
  const [form, setForm] = useState({
    title: article?.title || '',
    category: article?.category || categories[0]?.value || '',
    summary: article?.summary || '',
    body: article?.body || '',
    slug: '',
    published: article ? (typeof article.published === 'boolean' ? article.published : Boolean(article.published_at)) : false,
  })
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const update = (e) => setForm({ ...form, [e.target.name]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setErrors({})
    const payload = { title: form.title.trim(), category: form.category, summary: form.summary.trim(), body: form.body, published: form.published }
    if (!editing && form.slug.trim()) payload.slug = form.slug.trim()
    setBusy(true)
    try {
      if (editing) await updateArticle(article.id, payload)
      else await createArticle(payload)
      navigate('/admin/learning', { state: { notice: editing ? 'Article saved.' : 'Article created.' } })
    } catch (err) {
      const fields = getFieldErrors(err)
      setErrors(fields)
      setError(Object.keys(fields).length ? 'Please check the highlighted fields.' : getErrorMessage(err))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-xl border border-stone-200 bg-white p-6">
      <Input label="Title" name="title" required maxLength={200} value={form.title} onChange={update} error={errors.title} />
      <Select label="Category" name="category" value={form.category} onChange={update} options={categories} error={errors.category} />
      <Textarea label="Summary" name="summary" rows={3} maxLength={300} value={form.summary} onChange={update} hint={`${form.summary.length} of 300 characters. Shown on the guide cards.`} error={errors.summary} />
      <Textarea label="Article text" name="body" rows={16} required value={form.body} onChange={update} hint="Use # for headings, - for bullet lists, 1. for numbered lists and **bold** for emphasis." error={errors.body} />
      {editing ? (
        <p className="text-xs text-stone-500">Web address: /learn/<span className="font-semibold">{article.slug}</span> (can't be changed here)</p>
      ) : (
        <Input label="Web address ending (optional)" name="slug" value={form.slug} onChange={update} placeholder="how-big-a-system-do-i-need" hint="Leave blank to make it from the title." error={errors.slug} />
      )}
      <label className="flex items-center gap-2 text-sm font-medium text-ink">
        <input type="checkbox" name="published" checked={form.published} onChange={update} className="h-4 w-4 accent-[#C62828]" />
        {editing ? 'Published' : 'Publish now'}
      </label>
      {error && <Alert>{error}</Alert>}
      <div className="flex gap-3 sm:w-80">
        <Link to="/admin/learning" className="flex w-full items-center justify-center rounded-lg border border-stone-300 px-4 py-3 text-sm font-semibold text-ink hover:bg-stone-50">Cancel</Link>
        <Button loading={busy}>{editing ? 'Save changes' : 'Create article'}</Button>
      </div>
    </form>
  )
}

export default function ArticleEditor() {
  const { id } = useParams() // undefined on /admin/learning/new
  usePageTitle(id ? 'Edit article' : 'New article')
  const categories = useApi(() => getCategories(), [])
  const article = useApi(() => (id ? getArticleAdmin(id) : Promise.resolve(null)), [id])

  if (categories.loading || article.loading) return <Spinner label="Loading..." />
  const problem = categories.error || article.error
  if (problem) return <div className="mx-auto max-w-2xl"><ErrorState message={problem} onRetry={() => { categories.reload(); article.reload() }} /></div>

  return (
    <div className="mx-auto max-w-3xl">
      <Link to="/admin/learning" className="text-sm text-stone-500 hover:text-brand">&larr; All articles</Link>
      <h1 className="mt-3 text-2xl font-semibold text-ink">{id ? 'Edit article' : 'New article'}</h1>
      <div className="mt-5">
        <ArticleForm key={article.data?.id || 'new'} article={article.data} categories={categories.data} />
      </div>
    </div>
  )
}
