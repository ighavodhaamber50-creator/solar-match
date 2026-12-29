import { GoogleLogin } from '@react-oauth/google'
import { GOOGLE_ENABLED } from '../../utils/google'

// Google gives us a signed ID token ("credential"); we pass it to the page, which sends it to the API.
export default function GoogleButton({ onCredential, onError, text = 'continue_with' }) {
  if (!GOOGLE_ENABLED) return null
  return (
    <div className="flex justify-center">
      <GoogleLogin
        onSuccess={(response) => onCredential(response.credential)}
        onError={() => onError('Google sign-in did not work. Please try again, or use your email.')}
        text={text}
        shape="rectangular"
        width="320"
      />
    </div>
  )
}
