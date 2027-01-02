import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import Alert from '../../components/ui/Alert'
import Button from '../../components/ui/Button'
import Spinner from '../../components/ui/Spinner'
import ErrorState from '../../components/ui/ErrorState'
import StarPicker from '../../components/ui/StarPicker'
import Textarea from '../../components/ui/Textarea'
import { useApi } from '../../hooks/useApi'
import { usePageTitle } from '../../hooks/usePageTitle'
import { getRequest } from '../../api/customer'
import { createReview } from '../../api/account'
import { getErrorMessage, getFieldErrors } from '../../api/errors'

export default function ReviewForm() {
  usePageTitle('Leave a review')
  const { id } = useParams()
  const [params] = useSearchParams()
  const { data, loading, error, reload } = useApi(() => getRequest(id), [id])
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  if (loading && !data) return <Spinner label="Loading..." />
  if (error) return <div className="mx-auto max-w-xl"><ErrorState message={error} onRetry={reload} /></div>

  // Only the quotation you accepted can be reviewed.
  const accepted = (data.quotations || []).filter((q) => q.status === 'accepted')
  const quotation = accepted.find((q) => String(q.id) === params.get('quotation')) || accepted[0]

  if (!quotation) {
    return (
      <div className="mx-auto max-w-xl rounded-xl border border-stone-200 bg-surface p-6 text-center">
        <h1 className="text-lg font-semibold text-ink">You can't review yet</h1>
        <p className="mt-2 text-sm text-stone-500">You can review an installer after you accept one of their quotations.</p>
        <Link to={`/customer/requests/${id}`} className="mt-4 inline-block text-sm font-semibold text-link hover:underline">Back to your request</Link>
      </div>
    )
  }

  if (done) {
    return (
      <div className="mx-auto max-w-xl rounded-xl border border-stone-200 bg-surface p-8 text-center">
        <h1 className="text-xl font-semibold text-ink">Thank you for your review</h1>
        <p className="mt-2 text-sm text-stone-500">It now appears on {quotation.company_name}'s profile with your first name and last initial.</p>
        <Link to={`/installers/${quotation.installer_id}`} className="mt-5 inline-block rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-on-brand hover:bg-brand-dark">See the profile</Link>
      </div>
    )
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setFormError('')
    setErrors({})
    if (!rating) {
      setFormError('Choose a rating from 1 to 5 stars.')
      return
    }
    const body = { quotation_id: quotation.id, rating }
    if (comment.trim()) body.comment = comment.trim()
    setBusy(true)
    try {
      await createReview(body)
      setDone(true)
    } catch (err) {
      const fields = getFieldErrors(err)
      setErrors(fields)
      setFormError(getErrorMessage(err)) // for example: you have already reviewed this installer
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-xl">
      <Link to={`/customer/requests/${id}`} className="text-sm text-stone-500 hover:text-link">&larr; Back to your request</Link>
      <h1 className="mt-4 text-2xl font-semibold text-ink">Review {quotation.company_name}</h1>
      <p className="mt-1 text-sm text-stone-500">You can review an installer once. Your first name and last initial are shown with it.</p>
      <form onSubmit={handleSubmit} className="mt-6 space-y-5 rounded-xl border border-stone-200 bg-surface p-6">
        <div>
          <p className="mb-1 text-xs font-semibold text-stone-700">Your rating</p>
          <StarPicker value={rating} onChange={setRating} />
          {errors.rating && <p className="mt-1 text-xs text-red-600">{errors.rating}</p>}
        </div>
        <Textarea label="Comment (optional)" value={comment} onChange={(e) => setComment(e.target.value)} placeholder="How was the work, the timing and the communication?" error={errors.comment} />
        {formError && <Alert>{formError}</Alert>}
        <Button loading={busy}>Submit review</Button>
      </form>
    </div>
  )
}
