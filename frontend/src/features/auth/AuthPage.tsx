import { useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Brain, AlertCircle, Eye, EyeOff, Loader2, Mic, MapPin, CalendarDays } from 'lucide-react'
import { AiOrb } from '../../shared/ui/AiOrb'
import type { DeviceModelStatus } from '../../shared/types'
import { useAuth } from './useAuth'
import { useToast } from '../../shared/toast/useToast'

type AuthMode = 'login' | 'register'

const SHOWCASE_STATUS: DeviceModelStatus = {
  availability: 'available', downloadProgress: 1, isDownloading: false,
  isReady: true, checkedAt: 0, details: '',
}

export function AuthPage() {
  const { login, register, authLoading, authError } = useAuth()
  const { showToast } = useToast()
  const navigate = useNavigate()

  const [mode, setMode] = useState<AuthMode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPwd, setShowPwd] = useState(false)
  const [localError, setLocalError] = useState('')

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault()
    setLocalError('')

    if (mode === 'register') {
      if (password.length < 6) {
        setLocalError('Le mot de passe doit comporter au moins 6 caractères.')
        return
      }
      if (password !== confirmPassword) {
        setLocalError('Les mots de passe ne correspondent pas.')
        return
      }
    }

    try {
      if (mode === 'login') {
        await login(email.trim(), password)
        showToast({ type: 'success', message: 'Connexion réussie. Bienvenue !' })
      } else {
        await register(email.trim(), password)
        showToast({ type: 'success', message: 'Compte créé avec succès. Bienvenue dans Life Trace !' })
      }
      navigate('/', { replace: true })
    } catch {
      // authError is set by context; nothing else to do here
    }
  }, [mode, email, password, confirmPassword, login, register, navigate, showToast])

  const displayError = localError || authError

  return (
    <div className="lt-auth-wrapper">
      {/* Left panel — branding */}
      <div className="lt-auth-panel-left">
        <div>
          <div className="lt-auth-logo" style={{ marginBottom: 24 }}>
            <div className="lt-auth-logo-icon">
              <Brain size={26} />
            </div>
            <span className="lt-auth-logo-text" style={{ color: '#fff', fontSize: 22 }}>Life Trace</span>
          </div>
          <h1>
            Votre mémoire<br />
            <span className="lt-auth-gradient-text">augmentée par l'IA</span>
          </h1>
          <div className="lt-auth-orbit" aria-hidden="true">
            <AiOrb status={SHOWCASE_STATUS} size={96} />
            <span className="lt-auth-memory"><Mic size={13} /> Réunion de vendredi</span>
            <span className="lt-auth-memory"><MapPin size={13} /> Chez Karim</span>
            <span className="lt-auth-memory"><CalendarDays size={13} /> 27 novembre</span>
          </div>
        </div>
      </div>

      {/* Right panel — form */}
      <div className="lt-auth-panel-right">
        <div className="lt-auth-form-box">
          <div className="lt-auth-logo">
            <div className="lt-auth-logo-icon">
              <Brain size={22} />
            </div>
            <span className="lt-auth-logo-text">Life Trace</span>
          </div>

          <h2>{mode === 'login' ? 'Connexion' : 'Créer un compte'}</h2>
          <p className="subtitle">
            {mode === 'login'
              ? 'Accédez à votre mémoire personnelle.'
              : 'Commencez à capturer vos souvenirs.'}
          </p>

          {displayError && (
            <div className="lt-auth-error">
              <AlertCircle size={16} className="lt-toast-icon" style={{ marginTop: 1 }} />
              <span>{displayError}</span>
            </div>
          )}

          <form className="lt-auth-form" onSubmit={(e) => void handleSubmit(e)}>
            <div className="lt-form-group">
              <label className="lt-label" htmlFor="auth-email">Adresse e-mail</label>
              <input
                id="auth-email"
                type="email"
                className="lt-input"
                placeholder="votre@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                autoFocus
              />
            </div>

            <div className="lt-form-group">
              <label className="lt-label" htmlFor="auth-password">Mot de passe</label>
              <div style={{ position: 'relative' }}>
                <input
                  id="auth-password"
                  type={showPwd ? 'text' : 'password'}
                  className="lt-input"
                  placeholder={mode === 'register' ? 'Min. 6 caractères' : 'Votre mot de passe'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  style={{ paddingRight: 44 }}
                />
                <button
                  type="button"
                  onClick={() => setShowPwd(v => !v)}
                  style={{
                    position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
                    background: 'none', border: 'none', cursor: 'pointer', color: 'var(--lt-text-subtle)',
                    padding: 4, lineHeight: 0,
                  }}
                  aria-label={showPwd ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                >
                  {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {mode === 'register' && (
              <div className="lt-form-group">
                <label className="lt-label" htmlFor="auth-confirm">Confirmer le mot de passe</label>
                <input
                  id="auth-confirm"
                  type={showPwd ? 'text' : 'password'}
                  className="lt-input"
                  placeholder="Confirmez votre mot de passe"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  autoComplete="new-password"
                />
              </div>
            )}

            <button
              type="submit"
              className="lt-btn lt-btn-primary lt-btn-lg"
              disabled={authLoading}
              style={{ width: '100%', justifyContent: 'center' }}
            >
              {authLoading && <Loader2 size={16} className="lt-spin" />}
              {mode === 'login' ? 'Se connecter' : 'Créer mon compte'}
            </button>
          </form>

          <div className="lt-auth-toggle">
            {mode === 'login' ? (
              <>
                Pas encore de compte ?{' '}
                <button onClick={() => { setMode('register'); setLocalError('') }}>
                  Créer un compte
                </button>
              </>
            ) : (
              <>
                Déjà un compte ?{' '}
                <button onClick={() => { setMode('login'); setLocalError('') }}>
                  Se connecter
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
