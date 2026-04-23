import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// Apply saved theme before render to avoid flash
const savedTheme = (() => {
  try {
    const stored = localStorage.getItem('flowcast-theme')
    if (stored) return JSON.parse(stored)?.state?.theme
  } catch {}
  return 'dark'
})()

if (savedTheme === 'light') {
  document.documentElement.classList.remove('dark')
} else {
  document.documentElement.classList.add('dark')
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
