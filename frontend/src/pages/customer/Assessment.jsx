import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, X } from 'lucide-react'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import Button from '../../components/ui/Button'
import Alert from '../../components/ui/Alert'
import { useApi } from '../../hooks/useApi'
import { usePageTitle } from '../../hooks/usePageTitle'
import { createAssessment, listAssessments } from '../../api/customer'
import { getErrorMessage, getFieldErrors } from '../../api/errors'
import { formatDate, formatNaira, formatNumber } from '../../utils/format'

const PROPERTY_TYPES = [{ value: 'residential', label: 'Residential' }, { value: 'commercial', label: 'Commercial' }]
const OBJECTIVES = [
  { value: 'backup_power', label: 'Backup power during outages' },
  { value: 'reduce_bills', label: 'Reduce my electricity bills' },
  { value: 'off_grid', label: 'Go off-grid' },
]
const objectiveLabel = (v) => OBJECTIVES.find((o) => o.value === v)?.label || v

// Quick-add buttons only fill in the boxes. You can change every number. Results always come from the server.
const PRESETS = [['Refrigerator', 150, 1, 8], ['LED bulbs', 10, 6, 6], ['Ceiling fan', 75, 2, 8], ['Television', 100, 1, 5], ['Laptop', 65, 1, 6], ['Air conditioner', 1000, 1, 6]]

let rowCounter = 0
const newRow = (name = '', watts = '', quantity = 1, hours = '') => ({ key: ++rowCounter, name, watts, quantity, hours_per_day: hours })

const cell = 'w-full rounded-lg border border-stone-300 bg-surface px-3 py-2 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20'

function Assumptions({ value }) {
  if (!value) return null
  const items = Array.isArray(value) ? value.map((v) => [null, v]) : typeof value === 'object' ? Object.entries(value) : [[null, value]]
  return (
    <div className="mt-4">
      <p className="text-xs font-semibold text-stone-500">Assumptions used by the server</p>
      <ul className="mt-1 space-y-0.5 text-xs text-stone-600">
        {items.map(([k, v], i) => (
          <li key={i}>{k ? `${k.replace(/_/g, ' ')}: ` : ''}{typeof v === 'object' ? JSON.stringify(v) : String(v)}</li>
        ))}
      </ul>
    </div>
  )
}

function Result({ result }) {
  const rows = [
    ['Daily energy use', `${formatNumber(result.daily_energy_wh)} Wh`],
    ['Peak load', `${formatNumber(result.peak_load_w)} W`],
    ['Solar array', `${formatNumber(result.recommended_array_wp)} Wp`],
    ['Solar panels', formatNumber(result.recommended_panels)],
    ['Battery', `${formatNumber(result.recommended_battery_wh)} Wh`],
  ]
  const prefill = new URLSearchParams({ property_type: result.property_type || '', state: result.state || '', city: result.city || '' })
  return (
    <div>
      <p className="text-xs font-semibold tracking-wide text-stone-500">SERVER ESTIMATE</p>
      <p className="mt-1 text-3xl font-semibold text-ink">{formatNumber(result.recommended_inverter_va)} VA</p>
      <p className="text-sm text-stone-500">recommended inverter size</p>
      <p className="mt-2 text-sm font-medium text-ink">Recommended system: {formatNumber(result.recommended_panels)} solar panels ({formatNumber(result.recommended_array_wp)} Wp) with a {formatNumber(result.recommended_battery_wh)} Wh battery.</p>
      <dl className="mt-4 divide-y divide-stone-200">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between py-2.5 text-sm"><dt className="text-stone-500">{label}</dt><dd className="font-semibold text-ink">{value}</dd></div>
        ))}
      </dl>
      <Assumptions value={result.assumptions} />
      {/* The disclaimer must always be shown with the numbers */}
      <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3">
        <p className="text-xs font-semibold text-amber-900">Disclaimer</p>
        <p className="mt-1 text-xs text-amber-900">{result.disclaimer}</p>
      </div>
      <Link to={`/customer/requests/new?${prefill}`} className="mt-5 block rounded-lg bg-brand py-3 text-center text-sm font-semibold text-on-brand hover:bg-brand-dark">Request quotations</Link>
    </div>
  )
}

export default function Assessment() {
  usePageTitle('Solar assessment')
  const [form, setForm] = useState({ property_type: 'residential', objective: 'backup_power', state: '', city: '', budget: '' })
  const [rows, setRows] = useState([newRow()])
  const [mode, setMode] = useState('quick') // 'quick' = daily kWh and peak kW, 'list' = appliance table
  const [quick, setQuick] = useState({ daily: '', peak: '' })
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)
  const resultRef = useRef(null)
  const history = useApi(() => listAssessments(1), [])

  useEffect(() => {
    if (result) resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [result])

  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value })
  const updateRow = (key, field, value) => setRows(rows.map((r) => (r.key === key ? { ...r, [field]: value } : r)))
  const addPreset = ([n, w, q, h]) => rows.length < 50 && setRows([...rows.filter((r) => r.name || r.watts), newRow(n, w, q, h)])

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setErrors({})
    // Quick estimate: turn the two numbers into one "whole property" appliance for the server.
    // Peak power (kW) becomes the watts, and daily kWh divided by peak kW gives the hours. The server
    // still does all the calculating and sizing.
    let quickHours = null
    if (mode === 'quick') {
      const daily = Number(quick.daily)
      const peak = Number(quick.peak)
      if (!(daily > 0) || !(peak > 0)) return setError('Enter your daily energy use and your peak power.')
      if (peak > 50) return setError('Peak power can be at most 50 kW.')
      quickHours = daily / peak
      if (quickHours > 24) return setError(`Your peak power is too low for your daily use. It must be at least ${(daily / 24).toFixed(2)} kW.`)
      if (quickHours < 0.1) return setError('Your daily use is very small compared with your peak power. Please check both numbers.')
    }
    const quickAppliance = (decimals) => [{ name: 'Whole property', watts: Math.round(Number(quick.peak) * 1000), quantity: 1, hours_per_day: Number(quickHours.toFixed(decimals)) }]
    const payload = {
      property_type: form.property_type,
      objective: form.objective,
      state: form.state.trim(),
      city: form.city.trim(),
      appliances: mode === 'quick' ? quickAppliance(2) : rows.map((r) => ({ name: r.name.trim(), watts: Number(r.watts), quantity: Number(r.quantity), hours_per_day: Number(r.hours_per_day) })),
    }
    if (form.budget !== '') payload.budget = Number(form.budget)
    setBusy(true)
    try {
      let data
      try {
        data = await createAssessment(payload)
      } catch (firstErr) {
        // If the server only accepts one decimal place for the hours, try once more that way.
        if (mode !== 'quick' || firstErr.response?.status !== 400) throw firstErr
        data = await createAssessment({ ...payload, appliances: quickAppliance(1) })
      }
      setResult(data)
      history.reload()
    } catch (err) {
      const fields = getFieldErrors(err)
      setErrors(fields)
      setError(Object.keys(fields).length ? 'Please check the highlighted fields.' : getErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="text-2xl font-semibold text-ink">Solar needs assessment</h1>
      <p className="mt-1 text-sm text-stone-500">List what you want to power. Our server estimates the system size for you.</p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-6">
        <section className="rounded-xl border border-stone-200 bg-surface p-5">
          <h2 className="text-base font-semibold text-ink">About your property</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Select label="Property type" name="property_type" value={form.property_type} onChange={update} options={PROPERTY_TYPES} error={errors.property_type} />
            <Select label="Objective" name="objective" value={form.objective} onChange={update} options={OBJECTIVES} error={errors.objective} />
            <Input label="Budget in naira (optional)" name="budget" type="number" min="0" step="1" inputMode="numeric" value={form.budget} onChange={update} placeholder="3000000" error={errors.budget} />
            <Input label="State" name="state" required value={form.state} onChange={update} placeholder="Oyo" error={errors.state} />
            <Input label="City" name="city" required value={form.city} onChange={update} placeholder="Ibadan" error={errors.city} />
          </div>
        </section>

        <div role="tablist" aria-label="How do you want to estimate?" className="flex gap-2">
          {[['quick', 'Quick estimate'], ['list', 'Appliance list']].map(([value, label]) => (
            <button key={value} type="button" role="tab" aria-selected={mode === value} onClick={() => setMode(value)}
              className={`rounded-full px-4 py-2 text-sm font-semibold ${mode === value ? 'bg-brand text-on-brand' : 'border border-stone-300 text-stone-700 hover:bg-stone-100'}`}>{label}</button>
          ))}
        </div>

        {mode === 'quick' && (
          <section className="rounded-xl border border-stone-200 bg-surface p-5">
            <h2 className="text-base font-semibold text-ink">Your electricity use</h2>
            <p className="mt-1 text-xs text-stone-500">Enter two numbers. Our server works out the inverter, panels and battery you need.</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Input label="Daily energy use (kWh per day)" type="number" required min="0.1" step="0.1" inputMode="decimal" value={quick.daily} onChange={(e) => setQuick({ ...quick, daily: e.target.value })} placeholder="8.5" hint="How much electricity you use in a day. Your meter or bill shows it in kWh." />
              <Input label="Peak power (kW)" type="number" required min="0.1" max="50" step="0.1" inputMode="decimal" value={quick.peak} onChange={(e) => setQuick({ ...quick, peak: e.target.value })} placeholder="3" hint="The most electricity you use at the same moment, for example when the AC, fridge and kettle run together." />
            </div>
          </section>
        )}

        {mode === 'list' && (
        <section className="rounded-xl border border-stone-200 bg-surface p-5">
          <h2 className="text-base font-semibold text-ink">Your appliances</h2>
          <p className="mt-1 text-xs text-stone-500">Add up to 50. Check the watts on each appliance label.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button key={p[0]} type="button" onClick={() => addPreset(p)} className="rounded-full border border-stone-300 bg-canvas px-3 py-1 text-xs font-medium text-stone-700 hover:bg-stone-100">+ {p[0]}</button>
            ))}
          </div>
          <div className="mt-4 hidden grid-cols-[2fr_1fr_1fr_1fr_auto] gap-2 text-xs font-semibold text-stone-500 sm:grid">
            <span>Appliance</span><span>Watts</span><span>Quantity</span><span>Hours per day</span><span className="w-8" />
          </div>
          <ul className="mt-2 space-y-3 sm:space-y-2">
            {rows.map((r, i) => (
              <li key={r.key} className="grid grid-cols-2 gap-2 rounded-lg border border-stone-200 p-3 sm:grid-cols-[2fr_1fr_1fr_1fr_auto] sm:border-0 sm:p-0">
                <input aria-label={`Appliance ${i + 1} name`} required maxLength={100} placeholder="Name" value={r.name} onChange={(e) => updateRow(r.key, 'name', e.target.value)} className={`${cell} col-span-2 sm:col-span-1`} />
                <input aria-label={`Appliance ${i + 1} watts`} required type="number" min="1" max="50000" placeholder="Watts" value={r.watts} onChange={(e) => updateRow(r.key, 'watts', e.target.value)} className={cell} />
                <input aria-label={`Appliance ${i + 1} quantity`} required type="number" min="1" max="500" placeholder="Qty" value={r.quantity} onChange={(e) => updateRow(r.key, 'quantity', e.target.value)} className={cell} />
                <input aria-label={`Appliance ${i + 1} hours per day`} required type="number" min="0.1" max="24" step="0.1" placeholder="Hours" value={r.hours_per_day} onChange={(e) => updateRow(r.key, 'hours_per_day', e.target.value)} className={cell} />
                <button type="button" disabled={rows.length === 1} onClick={() => setRows(rows.filter((x) => x.key !== r.key))} aria-label={`Remove appliance ${i + 1}`} className="flex h-9 w-8 items-center justify-center self-center text-stone-400 hover:text-link disabled:opacity-30">
                  <X size={18} />
                </button>
              </li>
            ))}
          </ul>
          {errors.appliances && <p className="mt-2 text-xs text-red-600">{errors.appliances}</p>}
          <button type="button" disabled={rows.length >= 50} onClick={() => setRows([...rows, newRow()])} className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-link hover:underline disabled:opacity-40">
            <Plus size={16} /> Add appliance
          </button>
        </section>
        )}

        {error && <Alert>{error}</Alert>}
        <div className="sm:w-64"><Button loading={busy}>{busy ? 'Estimating...' : 'Estimate my system'}</Button></div>
      </form>

      {result && (
        <section ref={resultRef} className="mt-8 scroll-mt-6 rounded-xl border border-stone-200 bg-surface p-5 sm:p-6">
          <Result result={result} />
        </section>
      )}

      {history.data && history.data.results.length > 0 && (
        <section className="mt-10">
          <h2 className="text-base font-semibold text-ink">Your earlier assessments</h2>
          <ul className="mt-3 divide-y divide-stone-200 rounded-xl border border-stone-200 bg-surface">
            {history.data.results.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                <span>
                  <span className="font-semibold text-ink">{formatNumber(a.recommended_inverter_va)} VA</span>
                  <span className="text-stone-500"> · {objectiveLabel(a.objective)} · {a.city}</span>
                  {a.budget != null && <span className="text-stone-500"> · budget {formatNaira(a.budget)}</span>}
                </span>
                <span className="flex items-center gap-4">
                  <span className="text-xs text-stone-400">{formatDate(a.created_at)}</span>
                  <button onClick={() => setResult(a)} className="font-semibold text-link hover:underline">View</button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
