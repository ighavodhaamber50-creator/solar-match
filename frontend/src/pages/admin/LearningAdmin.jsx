import { useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import Alert from '../../components/ui/Alert'
import Badge from '../../components/ui/Badge'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import EmptyState from '../../components/ui/EmptyState'
import ErrorState from '../../components/ui/ErrorState'
import Pagination from '../../components/ui/Pagination'
import Spinner from '../../components/ui/Spinner'
import { useApi } from '../../hooks/useApi'
import { usePageTitle } from '../../hooks/usePageTitle'
import { deleteArticle, listArticlesAdmin, updateArticle } from '../../api/adminContent'
import { getErrorMessage } from '../../api/errors'
import { formatDate } from '../../utils/format'

const TABS = [['', 'All'], ['true', 'Published'], ['false', 'Drafts']]

export default function LearningAdmin() {
  usePageTitle('Learning content')
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  const published = ['true', 'false'].includes(params.get('published')) ? params.get('published') : ''
  const page = Number(params.get('page')) || 1
  const { data, loading, error, reload } = useApi(() => listArticlesAdmin({ published, page }), [published, page])
  const [notice, setNotice] = useState(location.state?.notice || '')
  const [noticeError, setNoticeError] = useState('')
  const [deleting, setDeleting] = useState(null)
  const [busy, setBusy] = useState(false)
  const [dialogError, setDialogError] = useState('')

  function change(changes) {
    const next = new URLSearchParams(params)
    Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, String(value)) : next.delete(key)))
    setParams(next)
  }

  // The list may or may not send a "published" flag, so fall back to the publish date.
  const isPublished = (a) => (typeof a.published === 'boolean' ? a.published : Boolean(a.published_at))

  async function togglePublish(a) {
    setNotice('')
    setNoticeError('')
    try {
      await updateArticle(a.id, { published: !isPublished(a) })
      setNotice(isPublished(a) ? `"${a.title}" is now a draft.` : `"${a.title}" is now published.`)
      reload()
    } catch (err) {
      setNoticeError(getErrorMessage(err))
    }
  }

  async function handleDelete() {
    setBusy(true)
    setDialogError('')
    try {
      await deleteArticle(deleting.id)
      setNotice(`"${deleting.title}" was deleted.`)
      setDeleting(null)
      reload()
    } catch (err) {
      setDialogError(getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const tab = (active) => `border-b-2 px-1 pb-2 text-sm font-semibold ${active ? 'border-brand text-brand' : 'border-transparent text-stone-500 hover:text-ink'}`

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Learning content</h1>
          <p className="mt-1 text-sm text-stone-500">Write guides for customers. Drafts stay private until you publish them.</p>
        </div>
        <Link to="/admin/learning/new" className="rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-dark">New article</Link>
      </div>

      <div className="mt-5 flex gap-6 border-b border-stone-200">
        {TABS.map(([value, label]) => (
          <button key={label} className={tab(published === value)} onClick={() => { setNotice(''); change({ published: value, page: '' }) }}>{label}</button>
        ))}
      </div>

      <div className="mt-4 space-y-3">
        {notice && <Alert variant="success">{notice}</Alert>}
        {noticeError && <Alert>{noticeError}</Alert>}
      </div>

      <div className="mt-5">
        {loading && <Spinner label="Loading articles..." />}
        {error && <ErrorState message={error} onRetry={reload} />}
        {!loading && data && (data.results.length === 0 ? (
          <EmptyState title="No articles here" text="Write the first one with the New article button." />
        ) : (
          <>
            <ul className="space-y-3">
              {data.results.map((a) => (
                <li key={a.id} className="rounded-xl border border-stone-200 bg-white p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-base font-semibold text-ink">{a.title}</p>
                      <p className="text-xs text-stone-500">{a.category_label}{a.author_email ? ` · ${a.author_email}` : ''}{a.published_at ? ` · first published ${formatDate(a.published_at)}` : ''}</p>
                    </div>
                    <Badge tone={isPublished(a) ? 'green' : 'amber'}>{isPublished(a) ? 'Published' : 'Draft'}</Badge>
                  </div>
                  {a.summary && <p className="mt-2 line-clamp-2 text-sm text-stone-600">{a.summary}</p>}
                  <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold">
                    <Link to={`/admin/learning/${a.id}`} className="text-brand hover:underline">Edit</Link>
                    <button onClick={() => togglePublish(a)} className="text-brand hover:underline">{isPublished(a) ? 'Unpublish' : 'Publish'}</button>
                    {isPublished(a) && <Link to={`/learn/${a.slug}`} className="text-stone-500 hover:text-brand">View on site</Link>}
                    <button onClick={() => { setDialogError(''); setDeleting(a) }} className="text-stone-500 hover:text-brand">Delete</button>
                  </div>
                </li>
              ))}
            </ul>
            <Pagination data={data} page={page} onPageChange={(n) => change({ page: n === 1 ? '' : n })} />
          </>
        ))}
      </div>

      {deleting && (
        <ConfirmDialog title={`Delete "${deleting.title}"?`} confirmLabel="Delete" busy={busy} error={dialogError} onConfirm={handleDelete} onCancel={() => setDeleting(null)}>
          <p>The article is removed for good. This can't be undone. To hide it without deleting, unpublish it instead.</p>
        </ConfirmDialog>
      )}
    </div>
  )
}
