import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './app/App.tsx'
import './styles/base.css'
import './styles/components.css'
import './styles/theme.css'
import { applyTheme, getInitialTheme } from './shared/utils/theme.ts'

applyTheme(getInitialTheme())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
