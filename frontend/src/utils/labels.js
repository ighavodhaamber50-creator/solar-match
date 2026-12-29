// The five service categories the API uses, and the words people see.
export const SERVICE_CATEGORIES = [
  { value: 'installation', label: 'Installation' },
  { value: 'battery_inverter', label: 'Battery and inverter' },
  { value: 'maintenance', label: 'Maintenance' },
  { value: 'repair', label: 'Repair' },
  { value: 'consultation', label: 'Consultation' },
]

export const categoryLabel = (value) => SERVICE_CATEGORIES.find((c) => c.value === value)?.label || value

// Short list of what an installer offers, for the small tags on a card.
export function serviceTags(services = []) {
  const tags = services.map((s) => (typeof s === 'string' ? s : categoryLabel(s.category) || s.name)).filter(Boolean)
  return [...new Set(tags)]
}

export const initials = (name = '') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join('')

// Websites may be saved without http://, so add it before using the value as a link.
export const websiteUrl = (site = '') => (/^https?:\/\//i.test(site) ? site : `https://${site}`)
