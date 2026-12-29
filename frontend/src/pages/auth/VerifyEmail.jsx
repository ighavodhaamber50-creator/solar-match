import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { CheckCircle2, XCircle } from 'lucide-react'
import { verifyEmail } from '../../api/auth'
import { getErrorMessage } from '../../api/errors'

// The email link opens /verify-email?token=...  We read the token, send it to the API, then go to login.
export default function VerifyEmail() {
  const [params] = useSearchParams()
  const token = params.get('token')
  const navigate = useNavigate()
  const [status, setStatus] = useState(token ? 'working' : 'error')
  const [message, setMessage] = useState(token ? '' : 'This link is missing its token. Open the link from your email again.')
  const started = useRef(false)

  useEffect(() => {
    if (!token || started.current) return
    started.current = true // stops the request being sent twice in development
    verifyEmail(token)
      .then(() => setStatus('done'))
      .catch((err) => {
        setStatus('error')
        setMessage(err.response?.status === 400 ? 'This link is invalid or has expired. Verification links last 3 days.' : getErrorMessage(err))
      })
  }, [token])

  useEffect(() => {
    if (status !== 'done') return undefined
    const timer = setTimeout(() => navigate('/login', { replace: true, state: { verified: true } }), 2500)
    return () => clearTimeout(timer)
  }, [status, navigate])

  return (
    <div className="text-center">
      {status === 'working' && (
        <div role="status">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-stone-200 border-t-brand" />
          <h1 className="mt-5 text-2xl font-semibold text-ink">Verifying your email...</h1>
          <p className="mt-2 text-sm text-stone-500">The server may take a moment to wake up.</p>
        </div>
      )}
      {status === 'done' && (
        <>
          <CheckCircle2 className="mx-auto text-green-600" size={48} />
          <h1 className="mt-4 text-2xl font-semibold text-ink">Email verified</h1>
          <p className="mt-2 text-sm text-stone-500">Taking you to sign in...</p>
          <Link to="/login" state={{ verified: true }} className="mt-5 inline-block text-sm font-semibold text-brand hover:underline">Go to sign in now</Link>
        </>
      )}
      {status === 'error' && (
        <>
          <XCircle className="mx-auto text-red-600" size={48} />
          <h1 className="mt-4 text-2xl font-semibold text-ink">We could not verify your email</h1>
          <p className="mt-2 text-sm text-stone-500">{message}</p>
          <div className="mt-5 flex flex-col gap-2 text-sm font-semibold text-brand">
            <Link to="/check-your-email" className="hover:underline">Send me a new link</Link>
            <Link to="/login" className="hover:underline">Back to sign in</Link>
          </div>
        </>
      )}
    </div>
  )
}
