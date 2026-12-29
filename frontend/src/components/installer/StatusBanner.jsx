const STYLES = {
  pending: ['border-amber-200 bg-amber-50 text-amber-900', 'Your profile is waiting for approval', 'An admin is reviewing it. Your inbox and quoting unlock once it is approved.'],
  approved: ['border-green-200 bg-green-50 text-green-900', 'Your profile is approved', 'Customers can find you in the directory and send you requests.'],
  rejected: ['border-red-200 bg-red-50 text-red-900', 'Your profile was not approved', 'Update your details below and save. That sends it back for a new review.'],
}

export default function StatusBanner({ profile }) {
  const [style, title, text] = STYLES[profile.verification_status] || STYLES.pending
  return (
    <div className={`rounded-xl border p-4 ${style}`} role="status">
      <p className="text-sm font-semibold">{title}</p>
      <p className="mt-1 text-sm">{text}</p>
      {profile.verification_status === 'rejected' && profile.rejection_reason && (
        <p className="mt-2 text-sm"><span className="font-semibold">Reason from the admin: </span>{profile.rejection_reason}</p>
      )}
    </div>
  )
}
