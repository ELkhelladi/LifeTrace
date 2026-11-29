import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { ToastProvider } from '../shared/toast/ToastProvider'
import { AuthProvider } from '../features/auth/AuthProvider'
import { MemoriesProvider } from '../features/memories/MemoriesProvider'
import { ToastContainer } from '../shared/toast/ToastContainer'
import { AppShell } from '../shared/layout/AppShell'
import { AuthPage } from '../features/auth/AuthPage'
import { DashboardPage } from '../features/dashboard/DashboardPage'
import { MemoriesPage } from '../features/memories/MemoriesPage'
import { AssistantPage } from '../features/assistant/AssistantPage'
import { AccountPage } from '../features/account/AccountPage'
import { StoryPage } from '../features/story/StoryPage'
import { useAuth } from '../features/auth/useAuth'
import { Brain, Loader2 } from 'lucide-react'

function LoadingScreen() {
  return (
    <div className="lt-loading-screen">
      <div className="lt-loading-logo">
        <Brain size={28} />
      </div>
      <Loader2 size={22} className="lt-spin" style={{ color: 'var(--lt-violet)' }} />
      <p className="lt-loading-text">Chargement de Life Trace…</p>
    </div>
  )
}

function AppRoutes() {
  const { user, authLoading } = useAuth()

  if (authLoading) return <LoadingScreen />

  if (!user) {
    return (
      <Routes>
        <Route path="/auth" element={<AuthPage />} />
        <Route path="*" element={<Navigate to="/auth" replace />} />
      </Routes>
    )
  }

  return (
    <MemoriesProvider>
      <AppShell>
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/memories" element={<MemoriesPage />} />
          <Route path="/story" element={<StoryPage />} />
          <Route path="/assistant" element={<AssistantPage />} />
          <Route path="/account" element={<AccountPage />} />
          <Route path="/auth" element={<Navigate to="/" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
    </MemoriesProvider>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <ToastContainer />
          <AppRoutes />
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  )
}
