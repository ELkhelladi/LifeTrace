import type { Memory } from '../../shared/types'
import { getChromeVideoSources } from './media.utils'
import { formatMemoryDate, formatFileSize, getMemoryTypeLabel } from '../../shared/utils/format'
import { InferenceSourceBadge } from '../../shared/ui/Badge'
import {
  FileText, Image as ImageIcon, Music, Video, StickyNote,
  Trash2, Sparkles, Tag, ExternalLink, Calendar, Users, MapPin, Loader2, ListChecks,
} from 'lucide-react'

interface MemoryCardProps {
  memory: Memory
  onDelete: () => void
  onSummarize?: () => void
  onClassify?: () => void
  onAnalyze?: () => void
  analyzing?: boolean
  aiLoading?: boolean
}

const ROUTE_LABELS = {
  local_text: 'Analysé en local · Gemini Nano',
  local_rules: 'Analysé en local · règles',
  cloud_text: 'Texte anonymisé → Cloud',
  cloud_multimodal: 'Multimodal · Cloud',
} as const

function TypeBadge({ type }: { type: Memory['type'] }) {
  const configs = {
    note:  { label: 'Note',   className: 'lt-badge-neutral', icon: StickyNote },
    image: { label: 'Image',  className: 'lt-badge-blue',    icon: ImageIcon  },
    pdf:   { label: 'PDF',    className: 'lt-badge-danger',  icon: FileText   },
    audio: { label: 'Audio',  className: 'lt-badge-success', icon: Music      },
    video: { label: 'Vidéo',  className: 'lt-badge-violet',  icon: Video      },
  } as const
  const cfg = configs[type]
  if (!cfg) return null
  const Icon = cfg.icon
  return (
    <span className={`lt-badge ${cfg.className}`}>
      <Icon size={11} />
      {getMemoryTypeLabel(type)}
    </span>
  )
}

function MediaPlayer({ memory }: { memory: Memory }) {
  if (!memory.url) return null

  if (memory.type === 'image') {
    return (
      <div className="lt-media-player">
        <img
          src={memory.url}
          alt={memory.title || 'Image'}
          loading="lazy"
          onClick={() => window.open(memory.url, '_blank')}
        />
      </div>
    )
  }

  if (memory.type === 'audio') {
    return (
      <div className="lt-media-player">
        <audio controls preload="metadata" style={{ width: '100%' }}>
          <source src={memory.url} />
          Votre navigateur ne supporte pas la lecture audio.
        </audio>
      </div>
    )
  }

  if (memory.type === 'video') {
    const sources = getChromeVideoSources(memory.url)
    return (
      <div className="lt-media-player">
        <video controls playsInline preload="metadata" style={{ width: '100%', maxHeight: 300 }}>
          {sources.map((s, i) => (
            <source key={i} src={s.src} type={s.type} />
          ))}
          Votre navigateur ne supporte pas la lecture vidéo.
        </video>
      </div>
    )
  }

  if (memory.type === 'pdf') {
    return (
      <a
        className="lt-pdf-link"
        href={memory.url}
        target="_blank"
        rel="noopener noreferrer"
      >
        <FileText size={18} />
        <span>Ouvrir le PDF</span>
        <ExternalLink size={14} style={{ marginLeft: 'auto', opacity: 0.5 }} />
      </a>
    )
  }

  return null
}

export function MemoryCard({ memory, onDelete, onSummarize, onClassify, onAnalyze, analyzing, aiLoading }: MemoryCardProps) {
  const analysis = memory.analysis
  return (
    <div className="lt-memory-card">
      {/* Header */}
      <div className="lt-memory-header">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1, minWidth: 0 }}>
          <div className="lt-memory-meta">
            <TypeBadge type={memory.type} />
            {memory.aiInferenceSource && (
              <InferenceSourceBadge source={memory.aiInferenceSource} />
            )}
          </div>
          <h3 className="lt-memory-title">{memory.title || '—'}</h3>
        </div>
      </div>

      {/* Media content */}
      <MediaPlayer memory={memory} />

      {/* Text content */}
      {memory.type === 'note' && memory.content && (
        <p className="lt-memory-content">{memory.content}</p>
      )}

      {/* Summary */}
      {memory.summary && (
        <div className="lt-memory-summary">
          <strong style={{ display: 'block', marginBottom: 4, fontSize: 11.5, letterSpacing: 0.5, textTransform: 'uppercase', opacity: 0.6 }}>Résumé IA</strong>
          {memory.summary}
        </div>
      )}

      {analyzing && (
        <div className="lt-analyzing" role="status">
          <Loader2 size={14} className="lt-spin" />
          Analyse IA en cours…
        </div>
      )}

      {/* Entités détectées par l'analyse */}
      {analysis && (analysis.people.length > 0 || analysis.places.length > 0 || analysis.tasks.length > 0) && (
        <div className="lt-entities">
          {analysis.people.map((name) => (
            <span key={`p-${name}`} className="lt-entity lt-entity-person"><Users size={11} />{name}</span>
          ))}
          {analysis.places.map((name) => (
            <span key={`l-${name}`} className="lt-entity lt-entity-place"><MapPin size={11} />{name}</span>
          ))}
          {analysis.tasks.slice(0, 2).map((task) => (
            <span key={`t-${task}`} className="lt-entity lt-entity-task"><ListChecks size={11} />{task}</span>
          ))}
        </div>
      )}
      {analysis && (
        <p className="lt-analysis-route" title={analysis.note}>
          {ROUTE_LABELS[analysis.route]}
          {analysis.eventDate ? ` · événement du ${new Date(analysis.eventDate + 'T00:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}` : ''}
          {analysis.note ? ' · ⓘ' : ''}
        </p>
      )}

      {/* Category + tags */}
      {(memory.category ?? (memory.tags && memory.tags.length > 0)) && (
        <div className="lt-memory-tags">
          {memory.category && (
            <span className="lt-badge lt-badge-violet">
              <Tag size={10} />
              {memory.category}
            </span>
          )}
          {memory.tags?.map((tag) => (
            <span key={tag} className="lt-badge lt-badge-neutral">{tag}</span>
          ))}
        </div>
      )}

      {/* Meta info */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <span className="lt-memory-date" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <Calendar size={12} />
          {formatMemoryDate(memory.createdAt)}
        </span>
        {memory.bytes != null && memory.bytes > 0 && (
          <span className="lt-memory-date">· {formatFileSize(memory.bytes)}</span>
        )}
        {memory.originalFilename && (
          <span className="lt-memory-date" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 180 }}>
            · {memory.originalFilename}
          </span>
        )}
      </div>

      {/* Actions */}
      <div className="lt-memory-actions">
        {onAnalyze && !analysis && (
          <button
            type="button"
            className="lt-btn lt-btn-primary lt-btn-sm"
            onClick={onAnalyze}
            disabled={analyzing || aiLoading}
          >
            <Sparkles size={13} />
            Analyser
          </button>
        )}
        {onSummarize && (
          <button
            type="button"
            className="lt-btn lt-btn-secondary lt-btn-sm"
            onClick={onSummarize}
            disabled={aiLoading}
          >
            <Sparkles size={13} />
            Résumer
          </button>
        )}
        {onClassify && (
          <button
            type="button"
            className="lt-btn lt-btn-secondary lt-btn-sm"
            onClick={onClassify}
            disabled={aiLoading}
          >
            <Tag size={13} />
            Classer
          </button>
        )}
        <div className="lt-memory-actions-right">
          <button
            type="button"
            className="lt-btn lt-btn-danger lt-btn-sm"
            onClick={onDelete}
            aria-label="Supprimer ce souvenir"
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>
    </div>
  )
}
