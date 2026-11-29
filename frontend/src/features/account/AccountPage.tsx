import { Database, Cpu, LogOut, User } from 'lucide-react'
import { useAuth } from '../auth/useAuth'
import { useMemories } from '../memories/useMemories'
import { useToast } from '../../shared/toast/useToast'
import { useNavigate } from 'react-router-dom'
import { GeminiNanoDiagnostic } from "../../ai/GeminiNanoDiagnostic";
import { useState } from 'react'
import { PartnerExtensionSlot } from '../partner/PartnerExtensionSlot'
import { ConfirmModal } from '../../shared/ui/ConfirmModal'
import { formatFileSize } from '../../shared/utils/format'

export function AccountPage() {
  const { user, logout } = useAuth()
  const { memories } = useMemories()
  const { showToast } = useToast()
  const navigate = useNavigate()

  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false)
  const [logoutLoading, setLogoutLoading] = useState(false)

  const handleLogout = async () => {
    setLogoutLoading(true)
    try {
      await logout()
      showToast({ type: 'info', message: 'Vous êtes déconnecté de Life Trace.' })
      navigate('/auth', { replace: true })
    } catch {
      showToast({ type: 'error', message: 'Impossible de se déconnecter.' })
      setLogoutLoading(false)
    }
  }

  const totalBytes = memories.reduce((acc, m) => acc + (m.bytes ?? 0), 0)
  const mediaCount = memories.filter(m => m.type !== 'note').length

  const uid = user?.uid ?? '—'
  const email = user?.email ?? '—'
  const creationTime = user?.metadata?.creationTime
    ? new Date(user.metadata.creationTime).toLocaleDateString('fr-FR', {
        year: 'numeric', month: 'long', day: 'numeric',
      })
    : '—'

  return (
    <div className="lt-content-inner">
      <div className="lt-page-header">
        <h1 className="lt-page-title">Compte</h1>
      </div>

      <div className="lt-privacy-section">
        <h3><User size={16} /> Compte</h3>
        <div className="lt-info-row">
          <span className="lt-info-row-label">E-mail</span>
          <span className="lt-info-row-value">{email}</span>
        </div>
        <div className="lt-info-row">
          <span className="lt-info-row-label">Créé le</span>
          <span className="lt-info-row-value">{creationTime}</span>
        </div>
        <div className="lt-info-row">
          <span className="lt-info-row-label">Identifiant</span>
          <code style={{ fontSize: 12, wordBreak: 'break-all', color: 'var(--lt-text-muted)' }}>{uid}</code>
        </div>
      </div>

      <div className="lt-privacy-section">
        <h3><Database size={16} /> Données</h3>
        <div className="lt-info-row">
          <span className="lt-info-row-label">Souvenirs</span>
          <span className="lt-info-row-value">{memories.length}</span>
        </div>
        <div className="lt-info-row">
          <span className="lt-info-row-label">Fichiers</span>
          <span className="lt-info-row-value">{mediaCount}{totalBytes > 0 ? ` · ${formatFileSize(totalBytes)}` : ''}</span>
        </div>
      </div>

      <div className="lt-privacy-section">
        <h3><Cpu size={16} /> Traitement IA</h3>
        <div className="lt-info-row">
          <span className="lt-info-row-label">Notes · PDF</span>
          <span className="lt-info-row-value">Local — Gemini Nano (règles locales si indisponible)</span>
        </div>
        <div className="lt-info-row">
          <span className="lt-info-row-label">Images · Audio · Vidéo</span>
          <span className="lt-info-row-value">Cloud — Gemini</span>
        </div>
      </div>

      <PartnerExtensionSlot location="privacy_sections" />

      <div style={{ marginBottom: 16 }}>
        <GeminiNanoDiagnostic />
      </div>

      <div className="lt-privacy-section">
        <button type="button" className="lt-btn lt-btn-secondary" onClick={() => setShowLogoutConfirm(true)}>
          <LogOut size={15} />
          Se déconnecter
        </button>
      </div>

      {showLogoutConfirm && (
        <ConfirmModal
          open
          title="Se déconnecter ?"
          message="Vos données restent sauvegardées."
          confirmLabel="Se déconnecter"
          loading={logoutLoading}
          onConfirm={() => void handleLogout()}
          onCancel={() => setShowLogoutConfirm(false)}
        />
      )}
    </div>
  )
}
