import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { GoogleOAuthProvider } from '@react-oauth/google'
import './index.css'
import App from './App.jsx'
import { AuthProvider } from './context/AuthProvider.jsx'
import { ThemeProvider } from './context/ThemeProvider.jsx'

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID

// Order matters: the router must wrap AuthProvider because AuthProvider uses navigate().
const app = (
  <ThemeProvider>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </ThemeProvider>
)

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {/* Google's provider is only added once a Client ID is in .env */}
    {googleClientId ? <GoogleOAuthProvider clientId={googleClientId}>{app}</GoogleOAuthProvider> : app}
  </StrictMode>,
)
