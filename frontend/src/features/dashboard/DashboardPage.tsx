import { useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight, Brain, Clock, Cloud, Cpu, FileText, Flame, Image as ImageIcon,
  Mic, Music, Plus, Send, StickyNote, Video, AlertCircle,
} from 'lucide-react'
import { useAuth } from '../auth/useAuth'
import { useMemories } from '../memories/useMemories'
import { useMemorySearch } from '../memories/useMemorySearch'
import { useHybridAI } from '../../ai/useHybridAI'
import { PartnerExtensionSlot } from '../partner/PartnerExtensionSlot'
import { AiOrb } from '../../shared/ui/AiOrb'
import { computePulse } from './memoryPulse'
import { parseDateQuery } from '../../shared/utils/dateQuery'
import { formatFileSize, formatMemoryDate, getMemoryTypeLabel } from '../../shared/utils/format'
import type { Memory, MemoryType } from '../../shared/types'

const TYPE_META: Record<MemoryType, { icon: React.ReactNode; color: string }> = {
  note:  { icon: <StickyNote size={15} />, color: 'var(--lt-violet)' },
  image: { icon: <ImageIcon size={15} />,  color: '#38bdf8' },
  pdf:   { icon: <FileText size={15} />,   color: '#fb7185' },
  audio: { icon: <Music size={15} />,      color: '#34d399' },
  video: { icon: <Video size={15} />,      color: '#fbbf24' },
}

const SUGGESTIONS = [
  "Raconte ma journée d'hier",
  "Qu'ai-je appris récemment ?",
  'Quels thèmes reviennent le plus ?',
]

const QUICK_CAPTURE = [
  { tab: 'note',  label: 'Note',  icon: <StickyNote size={20} /> },
  { tab: 'file',  label: 'Image / PDF', icon: <ImageIcon size={20} /> },
  { tab: 'audio', label: 'Audio', icon: <Mic size={20} /> },
  { tab: 'video', label: 'Vidéo', icon: <Video size={20} /> },
]

function snippet(memory: Memory): string {
  const text = memory.summary || (memory.type === 'note' ? memory.content : memory.originalFilename || '')
  return text.length > 110 ? `${text.slice(0, 110)}…` : text
}

export function DashboardPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { memories, memoriesLoading, memoriesError } = useMemories()
  const { stats } = useMemorySearch(memories)
  const { deviceStatus, checkingStatus } = useHybridAI()
  const [question, setQuestion] = useState('')

  const pulse = useMemo(() => computePulse(memories, 20), [memories])
  const recent = memories.slice(0, 5)

  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Bonjour' : hour < 18 ? 'Bon après-midi' : 'Bonsoir'
  const name = (user?.email ?? '').split('@')[0] || 'vous'

  const ask = (event?: FormEvent, preset?: string) => {
    event?.preventDefault()
    const prompt = (preset ?? question).trim()
    // Une date dans la question → l'histoire de cette journée ; sinon l'assistant.
    const day = parseDateQuery(prompt)
    if (day) {
      navigate('/story', { state: { date: day } })
      return
    }
    navigate('/assistant', prompt ? { state: { prompt } } : undefined)
  }

  const composition = (Object.keys(TYPE_META) as MemoryType[]).map((type) => ({
    type,
    count: stats.byType[type] ?? 0,
  }))

  const kpis = [
    { label: 'Souvenirs', value: memoriesLoading ? '…' : String(stats.total), hint: 'au total' },
    { label: 'Cette semaine', value: memoriesLoading ? '…' : String(pulse.thisWeek), hint: 'captures' },
    { label: 'Série', value: memoriesLoading ? '…' : `${pulse.streak} j`, hint: 'jours consécutifs', icon: <Flame size={14} /> },
    { label: 'Stockage', value: stats.totalBytes > 0 ? formatFileSize(stats.totalBytes) : '—', hint: `${stats.summarizedCount} résumé${stats.summarizedCount > 1 ? 's' : ''} IA` },
  ]

  return (
    <div className="lt-content-inner lt-dash">
      {/* HERO */}
      <section className="lt-hero">
        <div className="lt-hero-glow" aria-hidden="true" />
        <h1>{greeting}, <span className="lt-gradient-text">{name}</span></h1>

        <form className="lt-ask" onSubmit={(e) => ask(e)}>
          <Brain size={18} className="lt-ask-icon" />
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Où ai-je rencontré Youssef ? Que s'est-il passé hier ?"
            aria-label="Poser une question à ma mémoire"
          />
          <button type="submit" className="lt-btn lt-btn-primary" aria-label="Envoyer">
            <Send size={15} /><span className="lt-hide-sm">Demander</span>
          </button>
        </form>

        <div className="lt-chips">
          {SUGGESTIONS.map((suggestion) => (
            <button key={suggestion} type="button" className="lt-chip" onClick={() => ask(undefined, suggestion)}>
              {suggestion}
            </button>
          ))}
        </div>
      </section>

      {memoriesError && (
        <div className="lt-banner-error" role="alert">
          <AlertCircle size={16} /> {memoriesError}
        </div>
      )}

      {/* KPI */}
      <section className="lt-kpis">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="lt-kpi">
            <span className="lt-kpi-label">{kpi.icon}{kpi.label}</span>
            <strong className="lt-kpi-value">{kpi.value}</strong>
          </div>
        ))}
      </section>

      {/* BENTO */}
      <section className="lt-bento">
        <article className="lt-card lt-bento-pulse">
          <header className="lt-card-head">
            <div>
              <h2>Pulse de mémoire</h2>
            </div>
            <div className="lt-legend" aria-hidden="true">
              <span>Moins</span>
              {[0, 1, 2, 3, 4].map((level) => <i key={level} className={`lt-pulse-cell lvl-${level}`} />)}
              <span>Plus</span>
            </div>
          </header>
          <div className="lt-pulse" role="img" aria-label={`Activité de capture : ${pulse.total} souvenirs sur ${pulse.weeks} semaines`}>
            {pulse.days.map((day) => (
              <i
                key={day.key}
                className={`lt-pulse-cell lvl-${day.level} ${day.future ? 'future' : ''}`}
                title={`${day.date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })} — ${day.count} souvenir${day.count > 1 ? 's' : ''}`}
              />
            ))}
          </div>
        </article>

        <article className="lt-card lt-bento-ai">
          <div className="lt-ai-hero">
            <AiOrb status={deviceStatus} checking={checkingStatus} size={88} />
            <div>
              <span className={`lt-source-badge ${deviceStatus.isReady ? 'lt-source-local' : 'lt-source-cloud'}`}>
                {deviceStatus.isReady ? <Cpu size={13} /> : <Cloud size={13} />}
                {checkingStatus ? 'Vérification…' : deviceStatus.isReady ? 'Local · Gemini Nano' : 'Cloud · Gemini'}
              </span>
              <h2>IA hybride</h2>
            </div>
          </div>
          <Link to="/assistant" className="lt-btn lt-btn-secondary lt-btn-sm">
            Ouvrir l'assistant <ArrowRight size={14} />
          </Link>
        </article>

        <article className="lt-card lt-bento-mix">
          <header className="lt-card-head">
            <div><h2>Composition</h2></div>
          </header>
          {stats.total === 0 ? (
            <p className="lt-muted-text">—</p>
          ) : (
            <>
              <div className="lt-mixbar">
                {composition.filter((c) => c.count > 0).map((c) => (
                  <span key={c.type} style={{ flex: c.count, background: TYPE_META[c.type].color }} title={`${getMemoryTypeLabel(c.type)} : ${c.count}`} />
                ))}
              </div>
              <ul className="lt-mixlist">
                {composition.map((c) => (
                  <li key={c.type}>
                    <span className="lt-mixdot" style={{ background: TYPE_META[c.type].color }} />
                    {getMemoryTypeLabel(c.type)}
                    <b>{c.count}</b>
                  </li>
                ))}
              </ul>
            </>
          )}
        </article>

        <article className="lt-card lt-bento-capture">
          <header className="lt-card-head">
            <div><h2>Capture rapide</h2></div>
          </header>
          <div className="lt-capture-grid">
            {QUICK_CAPTURE.map((item) => (
              <Link key={item.tab} to="/memories" state={{ openAdd: item.tab }} className="lt-capture">
                {item.icon}
                <span>{item.label}</span>
              </Link>
            ))}
          </div>
        </article>
      </section>

      <PartnerExtensionSlot location="dashboard_widgets" />

      {/* TIMELINE */}
      <section className="lt-card lt-timeline-card">
        <header className="lt-card-head">
          <div><h2><Clock size={16} /> Souvenirs récents</h2></div>
          <Link to="/memories" className="lt-btn lt-btn-ghost lt-btn-sm">Tout voir <ArrowRight size={14} /></Link>
        </header>

        {memoriesLoading && (
          <div className="lt-skeleton-list">
            {[0, 1, 2].map((i) => <div key={i} className="lt-skeleton" />)}
          </div>
        )}

        {!memoriesLoading && recent.length === 0 && (
          <div className="lt-empty-state">
            <div className="lt-empty-icon"><Brain size={28} /></div>
            <h3>Votre mémoire est vide</h3>
            <Link to="/memories" state={{ openAdd: 'note' }} className="lt-btn lt-btn-primary" style={{ marginTop: 8 }}>
              <Plus size={16} /> Ajouter un souvenir
            </Link>
          </div>
        )}

        {!memoriesLoading && recent.length > 0 && (
          <ol className="lt-timeline">
            {recent.map((memory) => (
              <li key={memory.id}>
                <Link to="/memories" state={{ search: memory.title }} className="lt-timeline-item">
                  <span className="lt-timeline-dot" style={{ color: TYPE_META[memory.type].color }}>
                    {TYPE_META[memory.type].icon}
                  </span>
                  <span className="lt-timeline-body">
                    <strong>{memory.title || 'Sans titre'}</strong>
                    {snippet(memory) && <em>{snippet(memory)}</em>}
                  </span>
                  <span className="lt-timeline-meta">
                    {memory.category && <span className="lt-badge lt-badge-violet">{memory.category}</span>}
                    <time>{formatMemoryDate(memory.createdAt)}</time>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  )
}
