import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import App from './App'
import { queryClient } from '@/lib/query-client'
import { ToastProvider } from '@/components/ui'
import './styles/global.css'

// Capture ?tg_login= before React Router redirects and strips the query string
try {
  const code = new URLSearchParams(window.location.search).get('tg_login')
  if (code) sessionStorage.setItem('sy_tg_login', code)
} catch {
  /* ignore */
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <App />
      </ToastProvider>
    </QueryClientProvider>
  </StrictMode>
)
