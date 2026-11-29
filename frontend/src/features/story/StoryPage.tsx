import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  AlertCircle, BookOpen, Calendar, Cloud, FileText, Image as ImageIcon, Link2, Loader2,
  MapPin, Music, RefreshCw, Search, Sparkles, StickyNote, Users, Video, Cpu,
} from 'lucide-react'
import { useMemories } from '../memories/useMemories'
import { generateDayStory, getMemoryDigest, type DayStory } from './dayStory.service'
import {
  formatDayLong, formatMemoryTime, getMemoriesForDay, getMemoryDay, isValidDayKey,
  parseDateQuery, toDayKey,
} from '../../shared/utils/dateQuery'
import { getMemoryTypeLabel } from '../../shared/utils/format'
import { EmptyState } from '../../shared/ui/EmptyState'
import type { Memory, MemoryType } from '../../shared/types'

const TYPE_ICONS: Record<MemoryType, ReactNode> = {
  note: <StickyNote size={15} />, image: <ImageIcon size={15} />, pdf: <FileText size={15} />,
  audio: <Music size={15} />, video: <Video size={15} />,
}

type StoryEntry = { story: DayStory } | { error: string }

function sharedEntities(a: Memory, b: Memory): string[] {
  const left = [...(a.analysis?.people ?? []), ...(a.analysis?.places ?? [])].map((x) => x.toLowerCase())
  const right = [...(b.analysis?.people ?? []), ...(b.analysis?.places ?? [])]
  return right.filter((item) => left.includes(item.toLowerCase()))
}

function renderStory(text: string) {
  return text.split(/(\[\d+\])/g).map((part, index) => {
    const match = part.match(/^\[(\d+)\]$/)
    if (!match) return <span key={index}>{part}</span>
    return (
      <button
        key={index}
        type="button"
        className="lt-cite"
        onClick={() => document.getElementById(`story-ev-${match[1]}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
        aria-label={`Voir le souvenir ${match[1]}`}
      >
        {match[1]}
      </button>
    )
  })
}

export function StoryPage() {
  const { memories, memoriesLoading, analyzingIds, analyzeExistingMemory } = useMemories()
  const navState = useLocation().state as { date?: string } | null

  const [pickedDay, setPickedDay] = useState<string | null>(
    isValidDayKey(navState?.date) ? navState.date : null
  )
  const [queryText, setQueryText] = useState('')
  const [queryError, setQueryError] = useState('')
  const [stories, setStories] = useState<Record<string, StoryEntry>>({})

  // Jours contenant des souvenirs (du plus récent au plus ancien)
  const days = useMemo(() => {
    const counts = new Map<string, number>()
    for (const memory of memories) {
      const key = getMemoryDay(memory)
      if (key) counts.set(key, (counts.get(key) ?? 0) + 1)
    }
    return [...counts.entries()].sort((a, b) => b[0].localeCompare(a[0]))
  }, [memories])

  const day = pickedDay ?? days[0]?.[0] ?? toDayKey(new Date())
  const dayMemories = useMemo(() => getMemoriesForDay(memories, day), [memories, day])
  const unanalyzed = dayMemories.filter((memory) => !memory.analysis)
  const dayAnalyzing = dayMemories.some((memory) => analyzingIds.includes(memory.id))

  const storyKey = `${day}|${dayMemories.map((m) => `${m.id}:${m.analysis?.analyzedAt ?? 0}`).join(',')}`
  const entry = stories[storyKey]
  const ready = dayMemories.length > 0 && !dayAnalyzing

  useEffect(() => {
    if (!ready || entry) return
    let cancelled = false
    generateDayStory(day, dayMemories)
      .then((story) => !cancelled && setStories((prev) => ({ ...prev, [storyKey]: { story } })))
      .catch((err: unknown) => {
        if (!cancelled) {
          setStories((prev) => ({
            ...prev,
            [storyKey]: { error: err instanceof Error ? err.message : "Impossible de générer l'histoire." },
          }))
        }
      })
    return () => { cancelled = true }
  }, [ready, entry, day, dayMemories, storyKey])

  const regenerate = () =>
    setStories((prev) => {
      const next = { ...prev }
      delete next[storyKey]
      return next
    })

  const onSearch = (event: FormEvent) => {
    event.preventDefault()
    const parsed = parseDateQuery(queryText)
    if (!parsed) {
      setQueryError("Je n'ai pas compris la date. Essayez « hier », « vendredi dernier » ou « 12 novembre ».")
      return
    }
    setQueryError('')
    setPickedDay(parsed)
  }

  const analyzeAll = async () => {
    for (const memory of unanalyzed) await analyzeExistingMemory(memory.id)
  }

  // Fil conducteur : personnes et lieux présents dans au moins 2 souvenirs du jour
  const threads = useMemo(() => {
    const tally = new Map<string, { label: string; kind: 'person' | 'place'; count: number }>()
    for (const memory of dayMemories) {
      const seen = new Set<string>()
      const items: [string, 'person' | 'place'][] = [
        ...(memory.analysis?.people ?? []).map((n): [string, 'person'] => [n, 'person']),
        ...(memory.analysis?.places ?? []).map((n): [string, 'place'] => [n, 'place']),
      ]
      for (const [label, kind] of items) {
        const key = `${kind}:${label.toLowerCase()}`
        if (seen.has(key)) continue
        seen.add(key)
        const current = tally.get(key)
        tally.set(key, { label, kind, count: (current?.count ?? 0) + 1 })
      }
    }
    return [...tally.values()].filter((item) => item.count >= 2).sort((a, b) => b.count - a.count)
  }, [dayMemories])

  return (
    <div className="lt-content-inner">
      <div className="lt-page-header">
        <h1 className="lt-page-title">Mon histoire</h1>
      </div>

      <form className="lt-story-search" onSubmit={onSearch}>
        <Search size={16} className="lt-ask-icon" />
        <input
          value={queryText}
          onChange={(e) => { setQueryText(e.target.value); setQueryError('') }}
          placeholder="Que s'est-il passé… hier ? vendredi dernier ? le 12 novembre ?"
          aria-label="Rechercher une journée"
        />
        <input
          type="date"
          className="lt-story-date"
          value={day}
          max={toDayKey(new Date())}
          onChange={(e) => e.target.value && setPickedDay(e.target.value)}
          aria-label="Choisir une date"
        />
        <button type="submit" className="lt-btn lt-btn-primary">Raconter</button>
      </form>
      {queryError && <p className="lt-story-hint" role="alert"><AlertCircle size={14} /> {queryError}</p>}

      {days.length > 0 && (
        <div className="lt-day-strip" aria-label="Jours avec des souvenirs">
          {days.slice(0, 12).map(([key, count]) => (
            <button
              key={key}
              type="button"
              className={`lt-day-chip ${key === day ? 'active' : ''}`}
              onClick={() => setPickedDay(key)}
            >
              <strong>{new Date(key + 'T00:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</strong>
              <span>{count}</span>
            </button>
          ))}
        </div>
      )}

      {memoriesLoading && <div className="lt-skeleton-list"><div className="lt-skeleton" /><div className="lt-skeleton" /></div>}

      {!memoriesLoading && dayMemories.length === 0 && (
        <EmptyState
          icon={<Calendar size={28} />}
          title="Aucun souvenir ce jour-là"
          description={`Rien n'a été enregistré pour le ${formatDayLong(day)}. Choisissez un autre jour ci-dessus.`}
          action={<Link to="/memories" state={{ openAdd: 'note' }} className="lt-btn lt-btn-primary">Ajouter un souvenir</Link>}
        />
      )}

      {dayMemories.length > 0 && (
        <>
          {/* RÉCIT */}
          <section className="lt-story-card">
            <div className="lt-story-head">
              <span className="lt-hero-badge"><BookOpen size={12} /> {formatDayLong(day)}</span>
              <button type="button" className="lt-btn lt-btn-ghost lt-btn-sm" onClick={regenerate} disabled={!ready || !entry}>
                <RefreshCw size={13} /> Régénérer
              </button>
            </div>

            {(!entry || dayAnalyzing) && (
              <div className="lt-story-loading" role="status">
                <Loader2 size={18} className="lt-spin" />
                {dayAnalyzing ? 'Analyse des souvenirs en cours…' : "Gemini relie vos souvenirs en une histoire…"}
              </div>
            )}

            {entry && !dayAnalyzing && 'error' in entry && (
              <div className="lt-banner-error" role="alert"><AlertCircle size={16} /> {entry.error}</div>
            )}

            {entry && !dayAnalyzing && 'story' in entry && (
              <>
                <h2 className="lt-story-title">{entry.story.title}</h2>
                <p className="lt-story-text">{renderStory(entry.story.story)}</p>
                <p className="lt-story-source">
                  {entry.story.source === 'in_cloud'
                    ? <><Cloud size={13} /> Raconté par Gemini Cloud · e-mails, téléphones et montants anonymisés</>
                    : <><Cpu size={13} /> Assemblage local (le Cloud n'a pas répondu)</>}
                </p>
              </>
            )}

            {unanalyzed.length > 0 && !dayAnalyzing && (
              <div className="lt-story-warn">
                <span>{unanalyzed.length} souvenir{unanalyzed.length > 1 ? 's' : ''} pas encore analysé{unanalyzed.length > 1 ? 's' : ''} : le récit sera plus riche une fois analysés.</span>
                <button type="button" className="lt-btn lt-btn-secondary lt-btn-sm" onClick={() => void analyzeAll()}>
                  <Sparkles size={13} /> Tout analyser
                </button>
              </div>
            )}
          </section>

          {threads.length > 0 && (
            <section className="lt-threads">
              <h3><Link2 size={15} /> Fil conducteur</h3>
              <div className="lt-entities">
                {threads.map((thread) => (
                  <span key={`${thread.kind}-${thread.label}`} className={`lt-entity ${thread.kind === 'person' ? 'lt-entity-person' : 'lt-entity-place'}`}>
                    {thread.kind === 'person' ? <Users size={11} /> : <MapPin size={11} />}
                    {thread.label} · {thread.count} souvenirs
                  </span>
                ))}
              </div>
            </section>
          )}

          {/* CHRONOLOGIE LIÉE */}
          <ol className="lt-story-timeline">
            {dayMemories.map((memory, index) => {
              const links = index > 0 ? sharedEntities(dayMemories[index - 1], memory) : []
              return (
                <li key={memory.id} id={`story-ev-${index + 1}`}>
                  {index > 0 && (
                    <div className="lt-story-link">
                      <span className="lt-story-link-line" />
                      {links.length > 0
                        ? <span className="lt-story-link-pill"><Link2 size={11} /> {links.join(' · ')}</span>
                        : <span className="lt-story-link-pill muted">puis</span>}
                    </div>
                  )}
                  <article className="lt-card lt-story-event">
                    <div className="lt-story-event-head">
                      <span className="lt-story-num">{index + 1}</span>
                      <span className="lt-story-icon">{TYPE_ICONS[memory.type]}</span>
                      <div className="lt-story-event-title">
                        <strong>{memory.title}</strong>
                        <small>{getMemoryTypeLabel(memory.type)}{formatMemoryTime(memory) ? ` · ${formatMemoryTime(memory)}` : ''}</small>
                      </div>
                      {memory.analysis && (
                        <span className={`lt-source-badge ${memory.analysis.source === 'on_device' ? 'lt-source-local' : 'lt-source-cloud'}`}>
                          {memory.analysis.source === 'on_device' ? <Cpu size={12} /> : <Cloud size={12} />}
                          {memory.analysis.source === 'on_device' ? 'Local' : 'Cloud'}
                        </span>
                      )}
                    </div>
                    <p className="lt-story-digest">{getMemoryDigest(memory)}</p>
                    {memory.analysis && (memory.analysis.people.length > 0 || memory.analysis.places.length > 0) && (
                      <div className="lt-entities">
                        {memory.analysis.people.map((n) => <span key={`p${n}`} className="lt-entity lt-entity-person"><Users size={11} />{n}</span>)}
                        {memory.analysis.places.map((n) => <span key={`l${n}`} className="lt-entity lt-entity-place"><MapPin size={11} />{n}</span>)}
                      </div>
                    )}
                    {memory.type === 'image' && memory.url && (
                      <img className="lt-story-thumb" src={memory.url} alt={memory.title} loading="lazy" />
                    )}
                  </article>
                </li>
              )
            })}
          </ol>
        </>
      )}
    </div>
  )
}
