// The Google button only shows when VITE_GOOGLE_CLIENT_ID is set in .env.
export const GOOGLE_ENABLED = Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID)
