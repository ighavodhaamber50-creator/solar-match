import { useState } from 'react'
import Alert from '../ui/Alert'
import Button from '../ui/Button'
import Input from '../ui/Input'
import Textarea from '../ui/Textarea'
import { sendQuote } from '../../api/installer'
import { getErrorMessage, getFieldErrors } from '../../api/errors'
import { todayString } from '../../utils/quotes'

export default function QuoteForm({ requestId, onSent }) {
  const [form, setForm] = useState({ amount: '', estimated_duration_days: '', valid_until: '', system_description: '', notes: '' })
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setErrors({})
    const body = {
      amount: Number(form.amount),
      estimated_duration_days: Number(form.estimated_duration_days),
      valid_until: form.valid_until,
      system_description: form.system_description.trim(),
    }
    if (form.notes.trim()) body.notes = form.notes.trim()
    setBusy(true)
    try {
      await sendQuote(requestId, body)
      onSent()
    } catch (err) {
      const fields = getFieldErrors(err)
      setErrors(fields)
      // For example: the request is no longer open, or you have already quoted.
      setError(Object.keys(fields).length ? 'Please check the highlighted fields.' : getErrorMessage(err))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Total price (₦)" name="amount" type="number" required min="1" step="1" inputMode="numeric" value={form.amount} onChange={update} placeholder="3450000" hint="Whole naira, including installation." error={errors.amount} />
        <Input label="Installation time (days)" name="estimated_duration_days" type="number" required min="1" step="1" inputMode="numeric" value={form.estimated_duration_days} onChange={update} placeholder="14" error={errors.estimated_duration_days} />
      </div>
      <Input label="Valid until" name="valid_until" type="date" required min={todayString()} value={form.valid_until} onChange={update} hint="The customer can't accept after this day." error={errors.valid_until} />
      <Textarea label="System description" name="system_description" required rows={4} value={form.system_description} onChange={update} placeholder="For example: 3.5 kVA hybrid inverter, 8 x 550 W panels, 7 kWh lithium battery, installation and commissioning" error={errors.system_description} />
      <Textarea label="Notes (optional)" name="notes" rows={2} value={form.notes} onChange={update} placeholder="Payment plan, warranty or anything else the customer should know" error={errors.notes} />
      {error && <Alert>{error}</Alert>}
      <div className="sm:w-56"><Button loading={busy}>{busy ? 'Sending...' : 'Send quotation'}</Button></div>
      <p className="text-xs text-stone-500">You can send one quotation per request, and it can't be edited afterwards.</p>
    </form>
  )
}
