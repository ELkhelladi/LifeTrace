import { useState, useCallback, useRef, useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import {
  Brain, Send, Loader2, Sparkles, AlertCircle, ChevronDown, ChevronUp,
  Cpu, Cloud, Download, RefreshCw,
} from 'lucide-react'
import { useHybridAI } from '../../ai/useHybridAI'
import { useMemories } from '../memories/useMemories'
import type { AIRunMode } from '../../shared/types'
import { InferenceSourceBadge } from '../../shared/ui/Badge'

interface ChatMessage {
  id: string
  role: 'user' | 'ai'
  text: string
  inferenceSource?: 'on_device' | 'in_cloud'
  timestamp: Date
}

const MODE_OPTIONS: { value: AIRunMode; label: string; desc: string; icon: React.ReactNode }[] = [
  {
    value: 'prefer_on_device',
    label: 'Préférer local',
    desc: 'Gemini Nano si disponible, sinon Cloud',
    icon: <Cpu size={14} />,
  },
  {
    value: 'prefer_in_cloud',
    label: 'Préférer Cloud',
    desc: 'Gemini Cloud (Gemini Flash Lite)',
    icon: <Cloud size={14} />,
  },
  {
    value: 'only_on_device',
    label: 'Local uniquement',
    desc: 'Gemini Nano seulement (peut échouer)',
    icon: <Cpu size={14} />,
  },
  {
    value: 'only_in_cloud',
    label: 'Cloud uniquement',
    desc: 'Gemini Cloud uniquement',
    icon: <Cloud size={14} />,
  },
]

export function AssistantPage() {
  const {
    deviceStatus,
    checkingStatus,
    preparingModel,
    prepareError,
    prepareDeviceModel,
    refreshDeviceStatus,
    runQuestion,
    runSynthesis,
  } = useHybridAI()

  const { memories } = useMemories()

  const [mode, setMode] = useState<AIRunMode>('prefer_on_device')
  const navState = useLocation().state as { prompt?: string } | null
  const [question, setQuestion] = useState(navState?.prompt ?? '')
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([])
  const [isAsking, setIsAsking] = useState(false)
  const [askError, setAskError] = useState('')

  const [synthTopic, setSynthTopic] = useState('')
  const [isSynthesizing, setIsSynthesizing] = useState(false)
  const [synthResult, setSynthResult] = useState('')
  const [synthError, setSynthError] = useState('')
  const [synthSource, setSynthSource] = useState<'on_device' | 'in_cloud' | null>(null)

  const [devicePanelOpen, setDevicePanelOpen] = useState(true)

  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [chatHistory])

  const handleAsk = useCallback(async (e: React.FormEvent) => {
    e.preventDefault()
    if (!question.trim() || isAsking) return
    const q = question.trim()
    setQuestion('')
    setAskError('')

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: q,
      timestamp: new Date(),
    }
    setChatHistory(prev => [...prev, userMsg])

    setIsAsking(true)
    try {
      const result = await runQuestion(q, { memories, mode })
      const aiMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'ai',
        text: result.text,
        inferenceSource: result.source,
        timestamp: new Date(),
      }
      setChatHistory(prev => [...prev, aiMsg])
    } catch (err) {
      setAskError(err instanceof Error ? err.message : 'Erreur lors de la requête IA.')
    } finally {
      setIsAsking(false)
    }
  }, [question, isAsking, runQuestion, memories, mode])

  const handleSynthesize = useCallback(async () => {
    if (memories.length === 0) {
      setSynthError('Aucun souvenir disponible pour la synthèse.')
      return
    }
    setIsSynthesizing(true)
    setSynthError('')
    setSynthResult('')
    setSynthSource(null)
    try {
      const result = await runSynthesis(memories, synthTopic.trim() || undefined, 'prefer_in_cloud')
      setSynthResult(result.text)
      setSynthSource(result.source ?? null)
    } catch (err) {
      setSynthError(err instanceof Error ? err.message : 'Erreur lors de la synthèse.')
    } finally {
      setIsSynthesizing(false)
    }
  }, [memories, synthTopic, runSynthesis])

  const getAvailabilityColor = () => {
    switch (deviceStatus.availability) {
      case 'available': return 'var(--lt-success)'
      case 'downloadable': return 'var(--lt-warning)'
      case 'downloading': return 'var(--lt-info)'
      default: return 'var(--lt-text-subtle)'
    }
  }

  return (
    <div className="lt-content-inner">
      <div className="lt-page-header">
        <h1 className="lt-page-title">Assistant IA Hybride</h1>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 300px', gap: 24, alignItems: 'start' }}>
        {/* Left: chat + synthesis */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Chat */}
          <div className="lt-card">
            <div className="lt-card-header">
              <h2 className="lt-card-title"><Brain size={18} /> Conversation</h2>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <select
                  className="lt-select"
                  value={mode}
                  onChange={(e) => setMode(e.target.value as AIRunMode)}
                  style={{ fontSize: 13, padding: '6px 10px', border: '1px solid var(--lt-border)', borderRadius: 'var(--lt-radius-sm)', background: 'var(--lt-surface)', cursor: 'pointer' }}
                  aria-label="Mode d'inférence"
                >
                  {MODE_OPTIONS.map(opt => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Chat history */}
            <div className="lt-chat-wrapper">
              <div className="lt-chat-history" role="log" aria-live="polite">
                {chatHistory.length === 0 && (
                  <div style={{ textAlign: 'center', padding: 32, color: 'var(--lt-text-subtle)' }}>
                    <Sparkles size={28} style={{ margin: '0 auto 12px', display: 'block', opacity: 0.5 }} />
                    <p style={{ fontSize: 14 }}>{memories.length} souvenir(s) disponibles</p>
                  </div>
                )}
                {chatHistory.map((msg) => (
                  <div
                    key={msg.id}
                    className={`lt-chat-bubble ${msg.role === 'user' ? 'lt-chat-bubble-user' : 'lt-chat-bubble-ai'}`}
                  >
                    <div style={{ whiteSpace: 'pre-wrap' }}>{msg.text}</div>
                    {msg.role === 'ai' && msg.inferenceSource && (
                      <div className="lt-chat-bubble-meta">
                        <InferenceSourceBadge source={msg.inferenceSource} />
                        <span>{msg.timestamp.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                    )}
                  </div>
                ))}
                {isAsking && (
                  <div className="lt-chat-bubble lt-chat-bubble-ai" style={{ opacity: 0.7 }}>
                    <Loader2 size={16} className="lt-spinner" />
                    <span style={{ fontSize: 13, color: 'var(--lt-text-muted)' }}>Gemini réfléchit…</span>
                  </div>
                )}
                {askError && (
                  <div className="lt-alert lt-alert-error">
                    <AlertCircle size={15} />
                    {askError}
                  </div>
                )}
                <div ref={bottomRef} />
              </div>

              {/* Input */}
              <form onSubmit={(e) => void handleAsk(e)} className="lt-chat-input-row">
                <textarea
                  className="lt-textarea"
                  placeholder="Posez une question à Gemini…"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  rows={2}
                  disabled={isAsking}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      void handleAsk(e as unknown as React.FormEvent)
                    }
                  }}
                />
                <button
                  type="submit"
                  className="lt-btn lt-btn-primary"
                  disabled={!question.trim() || isAsking}
                  aria-label="Envoyer"
                  style={{ alignSelf: 'flex-end' }}
                >
                  {isAsking ? <Loader2 size={16} className="lt-spinner" /> : <Send size={16} />}
                </button>
              </form>
            </div>
          </div>

          {/* Synthesis */}
          <div className="lt-card">
            <div className="lt-card-header">
              <h2 className="lt-card-title"><Sparkles size={18} /> Synthèse de souvenirs</h2>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="lt-form-group">
                <label className="lt-label" htmlFor="synth-topic">Thème (optionnel)</label>
                <input
                  id="synth-topic"
                  type="text"
                  className="lt-input"
                  placeholder="Ex : vacances, famille, travail…"
                  value={synthTopic}
                  onChange={(e) => setSynthTopic(e.target.value)}
                />
              </div>
              <button
                type="button"
                className="lt-btn lt-btn-primary"
                onClick={() => void handleSynthesize()}
                disabled={isSynthesizing || memories.length === 0}
              >
                {isSynthesizing ? <Loader2 size={15} className="lt-spinner" /> : <Sparkles size={15} />}
                {isSynthesizing ? 'Synthèse en cours…' : `Synthétiser ${memories.length} souvenir(s)`}
              </button>
              {synthError && (
                <div className="lt-alert lt-alert-error"><AlertCircle size={15} />{synthError}</div>
              )}
              {synthResult && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--lt-text-muted)' }}>Résultat</span>
                    {synthSource && <InferenceSourceBadge source={synthSource} />}
                  </div>
                  <div
                    style={{
                      padding: '14px 16px',
                      background: 'var(--lt-violet-50)',
                      borderLeft: '3px solid var(--lt-violet)',
                      borderRadius: '0 var(--lt-radius-sm) var(--lt-radius-sm) 0',
                      fontSize: 14,
                      lineHeight: 1.65,
                      color: 'var(--lt-text)',
                      whiteSpace: 'pre-wrap',
                    }}
                  >
                    {synthResult}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: device status panel */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, position: 'sticky', top: 'calc(var(--lt-topbar-h) + 16px)' }}>
          <div className="lt-ai-status-panel">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div className="lt-ai-status-title">
                <Brain size={16} />
                Gemini Hybride
              </div>
              <button
                type="button"
                onClick={() => setDevicePanelOpen(v => !v)}
                style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.6)', cursor: 'pointer', padding: 4 }}
                aria-label={devicePanelOpen ? 'Réduire' : 'Développer'}
              >
                {devicePanelOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </button>
            </div>

            {devicePanelOpen && (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      background: getAvailabilityColor(),
                      flexShrink: 0,
                    }}
                  />
                  <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.75)', textTransform: 'capitalize' }}>
                    {checkingStatus ? 'Vérification…' : deviceStatus.availability}
                  </span>
                </div>

                <div className="lt-ai-status-detail">
                  {checkingStatus ? 'Vérification de Gemini Nano…' : deviceStatus.details}
                </div>

                {/* Progress bar during download */}
                {deviceStatus.isDownloading && deviceStatus.downloadProgress !== null && (
                  <div>
                    <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.6)', marginBottom: 6 }}>
                      Téléchargement : {Math.round(deviceStatus.downloadProgress * 100)}%
                    </div>
                    <div className="lt-progress-bar-wrap">
                      <div
                        className="lt-progress-bar-fill"
                        style={{ width: `${Math.round(deviceStatus.downloadProgress * 100)}%` }}
                      />
                    </div>
                  </div>
                )}

                {prepareError && (
                  <div style={{ fontSize: 12, color: 'rgba(255,100,100,0.9)', lineHeight: 1.5 }}>
                    {prepareError}
                  </div>
                )}

                {/* Buttons */}
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {(deviceStatus.availability === 'downloadable' || deviceStatus.availability === 'unavailable') && (
                    <button
                      type="button"
                      className="lt-btn lt-btn-secondary lt-btn-sm"
                      onClick={() => void prepareDeviceModel()}
                      disabled={preparingModel}
                      style={{ fontSize: 12 }}
                    >
                      {preparingModel
                        ? <><Loader2 size={12} className="lt-spinner" /> Activation…</>
                        : <><Download size={12} /> Activer Gemini Nano</>
                      }
                    </button>
                  )}
                  <button
                    type="button"
                    className="lt-btn lt-btn-ghost lt-btn-sm"
                    onClick={() => void refreshDeviceStatus()}
                    disabled={checkingStatus}
                    style={{ fontSize: 12, color: 'rgba(255,255,255,0.6)' }}
                  >
                    <RefreshCw size={12} />
                    Rafraîchir
                  </button>
                </div>

                <div style={{ display: 'flex', gap: 6 }}>
                  <span className={`lt-source-badge ${deviceStatus.isReady ? 'lt-source-local' : 'lt-source-cloud'}`}>
                    {deviceStatus.isReady ? '✓ Local' : '☁ Cloud'}
                  </span>
                  <span className="lt-badge lt-badge-midnight" style={{ fontSize: 11 }}>
                    Firebase AI Logic
                  </span>
                </div>
              </>
            )}
          </div>

          {/* Mode info */}
          <div className="lt-card lt-card-sm">
            <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--lt-text-muted)', marginBottom: 10 }}>
              Mode d'inférence actuel
            </div>
            {MODE_OPTIONS.filter(o => o.value === mode).map(opt => (
              <div key={opt.value} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: 14 }}>
                  {opt.icon}
                  {opt.label}
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--lt-text-muted)', lineHeight: 1.5 }}>
                  {opt.desc}
                </div>
              </div>
            ))}
          </div>

          {/* Context info */}
          <div className="lt-card lt-card-sm">
            <div style={{ fontSize: 12.5, color: 'var(--lt-text-muted)' }}>
              <strong style={{ color: 'var(--lt-text)', display: 'block', marginBottom: 6, fontSize: 13 }}>
                Contexte de souvenirs
              </strong>
              L'assistant a accès à vos <strong>{memories.length}</strong> souvenir(s) pour
              contextualiser ses réponses.
            </div>
          </div>
        </div>
      </div>

      {/* Mobile: device status below (hidden on desktop via media query inside a wrapper) */}
      <style>{`
        @media (max-width: 900px) {
          .lt-content-inner > div[style*="grid-template-columns"] {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>
    </div>
  )
}
