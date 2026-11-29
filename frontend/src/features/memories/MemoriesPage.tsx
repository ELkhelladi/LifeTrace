import { useState, useRef, useCallback, useEffect, type ChangeEvent } from 'react'
import { useLocation } from 'react-router-dom'
import {
  Plus, StickyNote, Image as ImageIcon, FileText, Mic, Video, Music,
  Search, Upload, MicOff, X, Loader2, AlertCircle, CheckCircle2, Sparkles,
} from 'lucide-react'
import { useMemories } from './useMemories'
import { useMemorySearch } from './useMemorySearch'
import { useAudioRecorder } from './useAudioRecorder'
import { useHybridAI } from '../../ai/useHybridAI'
import { useToast } from '../../shared/toast/useToast'
import type { Memory, MemoryType } from '../../shared/types'
import { MemoryCard } from './MemoryCard'
import { ConfirmModal } from '../../shared/ui/ConfirmModal'
import { EmptyState } from '../../shared/ui/EmptyState'
import { PartnerExtensionSlot } from '../partner/PartnerExtensionSlot'
import { validateMediaFile, detectMediaType } from './media.utils'
import { formatDuration } from '../../shared/utils/format'

function validateOrError(file: File): string | null {
  try {
    validateMediaFile(file)
    return null
  } catch (err) {
    return err instanceof Error ? err.message : 'Fichier invalide.'
  }
}

type AddTab = 'note' | 'file' | 'audio' | 'video'

const FILTER_TABS: { key: 'all' | MemoryType; label: string; icon: React.ReactNode }[] = [
  { key: 'all',   label: 'Tous',    icon: <Sparkles size={13} /> },
  { key: 'note',  label: 'Notes',   icon: <StickyNote size={13} /> },
  { key: 'image', label: 'Images',  icon: <ImageIcon size={13} /> },
  { key: 'video', label: 'Vidéos',  icon: <Video size={13} /> },
  { key: 'pdf',   label: 'PDF',     icon: <FileText size={13} /> },
  { key: 'audio', label: 'Audios',  icon: <Music size={13} /> },
]

export function MemoriesPage() {
  const {
    memories, memoriesLoading: refreshing, createNoteMemory: addNote,
    uploadMediaMemory: uploadMedia, removeMemory, patchMemory,
    analyzingIds, analyzeExistingMemory,
  } = useMemories()
  const { showToast } = useToast()
  const {
    runSummary, runClassification,
  } = useHybridAI()

  // Filter state
  const { filter, filteredMemories, stats, setQuery: setSearchQuery, setTypeFilter: setFilterType } =
    useMemorySearch(memories)
  const filterType: 'all' | MemoryType = filter.type ?? 'all'
  const searchQuery = filter.query ?? ""

  // Add section
  const navState = useLocation().state as { openAdd?: AddTab; search?: string } | null
  const [addOpen, setAddOpen] = useState(Boolean(navState?.openAdd))
  const [addTab, setAddTab] = useState<AddTab>(navState?.openAdd ?? 'note')

  useEffect(() => {
    if (navState?.search) setSearchQuery(navState.search)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Note form
  const [noteTitle, setNoteTitle] = useState('')
  const [noteContent, setNoteContent] = useState('')
  const [noteLoading, setNoteLoading] = useState(false)

  // File upload
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [fileTitle, setFileTitle] = useState('')
  const [uploadLoading, setUploadLoading] = useState(false)
  const [uploadError, setUploadError] = useState('')

  // Video upload
  const videoInputRef = useRef<HTMLInputElement>(null)
  const [videoTitle, setVideoTitle] = useState('')
  const [videoLoading, setVideoLoading] = useState(false)
  const [videoError, setVideoError] = useState('')

  // Audio recorder
  const {
    isRecording, isStartingRecording, micPermission,
    recordingSeconds, audioPreview, recorderError,
    startRecording, stopRecording, cancelRecording, buildRecordedFile,
  } = useAudioRecorder()
  const [audioTitle, setAudioTitle] = useState('')
  const [audioLoading, setAudioLoading] = useState(false)
  const [audioFileError, setAudioFileError] = useState('')
  const audioFileRef = useRef<HTMLInputElement>(null)

  // Delete modal
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)

  // AI loading per card
  const [aiLoadingId, setAiLoadingId] = useState<string | null>(null)

  // ── NOTE SUBMIT ───────────────────────────────────────────
  const handleNoteSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault()
    if (!noteTitle.trim() && !noteContent.trim()) return
    setNoteLoading(true)
    try {
      await addNote(noteTitle.trim() || 'Note sans titre', noteContent.trim())
      setNoteTitle('')
      setNoteContent('')
      setAddOpen(false)
      showToast({ type: 'success', message: 'Note ajoutée avec succès.' })
    } catch (err) {
      showToast({ type: 'error', message: err instanceof Error ? err.message : 'Erreur lors de l\'ajout de la note.' })
    } finally {
      setNoteLoading(false)
    }
  }, [addNote, noteTitle, noteContent, showToast])

  // ── FILE UPLOAD ───────────────────────────────────────────
  const handleFileUpload = useCallback(async (file: File) => {
    setUploadError('')
    const validationError = validateOrError(file)
    if (validationError) {
      setUploadError(validationError)
      return
    }
    const type = detectMediaType(file)
    if (!type || type === 'video') {
      setUploadError('Utilisez l\'onglet Vidéo pour les fichiers vidéo.')
      return
    }
    setUploadLoading(true)
    try {
      const title = fileTitle.trim() || file.name.replace(/\.[^.]+$/, '')
      await uploadMedia(file, type, title)
      setFileTitle('')
      if (fileInputRef.current) fileInputRef.current.value = ''
      setAddOpen(false)
      showToast({ type: 'success', message: `${type === 'image' ? 'Image' : type === 'pdf' ? 'PDF' : 'Fichier'} importé avec succès.` })
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Erreur lors de l\'upload.')
    } finally {
      setUploadLoading(false)
    }
  }, [fileTitle, uploadMedia, showToast])

  const onFileChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) void handleFileUpload(file)
  }, [handleFileUpload])

  // ── VIDEO UPLOAD ──────────────────────────────────────────
  const handleVideoUpload = useCallback(async (file: File) => {
    setVideoError('')
    const validationError = validateOrError(file)
    if (validationError) {
      setVideoError(validationError)
      return
    }
    setVideoLoading(true)
    try {
      const title = videoTitle.trim() || file.name.replace(/\.[^.]+$/, '')
      await uploadMedia(file, 'video', title)
      setVideoTitle('')
      if (videoInputRef.current) videoInputRef.current.value = ''
      setAddOpen(false)
      showToast({ type: 'success', message: 'Vidéo importée avec succès.' })
    } catch (err) {
      setVideoError(err instanceof Error ? err.message : 'Erreur lors de l\'upload vidéo.')
    } finally {
      setVideoLoading(false)
    }
  }, [videoTitle, uploadMedia, showToast])

  const onVideoChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) void handleVideoUpload(file)
  }, [handleVideoUpload])

  // ── AUDIO SAVE ────────────────────────────────────────────
  const handleSaveRecording = useCallback(async () => {
    const file = buildRecordedFile()
    if (!file) return
    setAudioLoading(true)
    try {
      const title = audioTitle.trim() || `Enregistrement ${new Date().toLocaleString('fr-FR')}`
      await uploadMedia(file, 'audio', title)
      setAudioTitle('')
      cancelRecording()
      setAddOpen(false)
      showToast({ type: 'success', message: 'Enregistrement audio sauvegardé.' })
    } catch (err) {
      showToast({ type: 'error', message: err instanceof Error ? err.message : 'Erreur lors de la sauvegarde audio.' })
    } finally {
      setAudioLoading(false)
    }
  }, [audioTitle, buildRecordedFile, uploadMedia, cancelRecording, showToast])

  const handleAudioFileImport = useCallback(async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setAudioFileError('')
    const validationError = validateOrError(file)
    if (validationError) {
      setAudioFileError(validationError)
      return
    }
    setAudioLoading(true)
    try {
      const title = audioTitle.trim() || file.name.replace(/\.[^.]+$/, '')
      await uploadMedia(file, 'audio', title)
      setAudioTitle('')
      if (audioFileRef.current) audioFileRef.current.value = ''
      setAddOpen(false)
      showToast({ type: 'success', message: 'Fichier audio importé avec succès.' })
    } catch (err) {
      setAudioFileError(err instanceof Error ? err.message : 'Erreur lors de l\'import audio.')
    } finally {
      setAudioLoading(false)
    }
  }, [audioTitle, uploadMedia, showToast])

  // ── DELETE ────────────────────────────────────────────────
  const handleDelete = useCallback(async () => {
    if (!deleteId) return
    setDeleteLoading(true)
    try {
      await removeMemory(deleteId)
      showToast({ type: 'success', message: 'Souvenir supprimé.' })
    } catch (err) {
      showToast({ type: 'error', message: err instanceof Error ? err.message : 'Erreur lors de la suppression.' })
    } finally {
      setDeleteLoading(false)
      setDeleteId(null)
    }
  }, [deleteId, removeMemory, showToast])

  // ── AI ACTIONS ────────────────────────────────────────────
  const handleSummarize = useCallback(async (memory: Memory) => {
    setAiLoadingId(memory.id)
    try {
      const result = await runSummary(memory)
      await patchMemory(memory.id, {
        summary: result.text,
        aiInferenceSource: result.source,
      })
      showToast({ type: 'success', title: 'Résumé généré', message: `Source : ${result.source === 'on_device' ? 'Gemini Nano (local)' : 'Gemini Cloud'}` })
    } catch (err) {
      showToast({ type: 'error', message: err instanceof Error ? err.message : 'Erreur IA.' })
    } finally {
      setAiLoadingId(null)
    }
  }, [runSummary, patchMemory, showToast])

  const handleClassify = useCallback(async (memory: Memory) => {
    setAiLoadingId(memory.id)
    try {
      const result = await runClassification(memory)
      await patchMemory(memory.id, {
        category: result.category,
        tags: result.tags,
        aiInferenceSource: result.source,
      })
      showToast({ type: 'success', title: 'Classification IA', message: `Catégorie : ${result.category ?? '—'}` })
    } catch (err) {
      showToast({ type: 'error', message: err instanceof Error ? err.message : 'Erreur IA.' })
    } finally {
      setAiLoadingId(null)
    }
  }, [runClassification, patchMemory, showToast])

  // ── RENDER ────────────────────────────────────────────────
  return (
    <div className="lt-content-inner">
      {/* Page header */}
      <div className="lt-page-header">
        <h1 className="lt-page-title">Mes souvenirs</h1>
      </div>

      {/* Toolbar */}
      <div className="lt-memories-toolbar">
        <div className="lt-search-bar">
          <Search size={15} className="lt-search-icon" />
          <input
            type="search"
            className="lt-input lt-search-input"
            placeholder="Rechercher dans les souvenirs…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Rechercher"
          />
        </div>
        <div className="lt-filter-tabs">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              className={`lt-filter-tab ${filterType === tab.key ? 'active' : ''}`}
              onClick={() => setFilterType(tab.key)}
            >
              {tab.icon}
              {tab.label}
              <span className="lt-filter-count">
                {tab.key === 'all' ? stats.total : stats.byType[tab.key as MemoryType] ?? 0}
              </span>
            </button>
          ))}
        </div>
        <PartnerExtensionSlot location="memories_toolbar" />
        <button
          type="button"
          className="lt-btn lt-btn-primary"
          onClick={() => { setAddOpen(v => !v); setAddTab('note') }}
        >
          {addOpen ? <X size={16} /> : <Plus size={16} />}
          {addOpen ? 'Fermer' : 'Ajouter'}
        </button>
      </div>

      {/* Add section */}
      {addOpen && (
        <div className="lt-add-section">
          {/* Tabs */}
          <div className="lt-add-tabs">
            {([
              { key: 'note',  label: 'Note',   icon: <StickyNote size={14} /> },
              { key: 'file',  label: 'Image / PDF', icon: <Upload size={14} /> },
              { key: 'audio', label: 'Audio',  icon: <Mic size={14} /> },
              { key: 'video', label: 'Vidéo',  icon: <Video size={14} /> },
            ] as const).map((t) => (
              <button
                key={t.key}
                type="button"
                className={`lt-add-tab ${addTab === t.key ? 'active' : ''}`}
                onClick={() => setAddTab(t.key)}
              >
                {t.icon}
                {t.label}
              </button>
            ))}
          </div>

          {/* Note tab */}
          {addTab === 'note' && (
            <form onSubmit={(e) => void handleNoteSubmit(e)} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="lt-form-group">
                <label className="lt-label" htmlFor="note-title">Titre</label>
                <input
                  id="note-title"
                  type="text"
                  className="lt-input"
                  placeholder="Titre de la note…"
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                />
              </div>
              <div className="lt-form-group">
                <label className="lt-label" htmlFor="note-content">Contenu</label>
                <textarea
                  id="note-content"
                  className="lt-textarea"
                  placeholder="Écrivez votre souvenir ici…"
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  rows={4}
                />
              </div>
              <div>
                <button
                  type="submit"
                  className="lt-btn lt-btn-primary"
                  disabled={noteLoading || (!noteTitle.trim() && !noteContent.trim())}
                >
                  {noteLoading ? <Loader2 size={15} className="lt-spinner" /> : <Plus size={15} />}
                  Enregistrer la note
                </button>
              </div>
            </form>
          )}

          {/* File tab (image + pdf) */}
          {addTab === 'file' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="lt-form-group">
                <label className="lt-label" htmlFor="file-title">Titre (optionnel)</label>
                <input
                  id="file-title"
                  type="text"
                  className="lt-input"
                  placeholder="Titre du fichier…"
                  value={fileTitle}
                  onChange={(e) => setFileTitle(e.target.value)}
                />
              </div>
              {uploadError && (
                <div className="lt-alert lt-alert-error">
                  <AlertCircle size={15} />
                  {uploadError}
                </div>
              )}
              <div
                className="lt-upload-zone"
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click() }}
              >
                <div className="lt-upload-icon">
                  {uploadLoading ? <Loader2 size={22} className="lt-spinner" /> : <Upload size={22} />}
                </div>
                <div className="lt-upload-label">{uploadLoading ? 'Upload en cours…' : 'Cliquez ou glissez un fichier'}</div>
                <div className="lt-upload-hint">Images (JPG, PNG, WebP, GIF) ou PDF — max. 10 Mo</div>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,.pdf,application/pdf"
                style={{ display: 'none' }}
                onChange={onFileChange}
                disabled={uploadLoading}
              />
            </div>
          )}

          {/* Audio tab */}
          {addTab === 'audio' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="lt-form-group">
                <label className="lt-label" htmlFor="audio-title">Titre (optionnel)</label>
                <input
                  id="audio-title"
                  type="text"
                  className="lt-input"
                  placeholder="Titre de l'enregistrement…"
                  value={audioTitle}
                  onChange={(e) => setAudioTitle(e.target.value)}
                />
              </div>

              {/* Recorder */}
              <div className={`lt-audio-recorder ${isRecording ? 'recording' : ''}`}>
                {recorderError && (
                  <div className="lt-alert lt-alert-error">
                    <AlertCircle size={15} />
                    {recorderError}
                  </div>
                )}
                {micPermission === 'denied' && (
                  <div className="lt-alert lt-alert-warning">
                    <MicOff size={15} />
                    Accès au microphone refusé. Autorisez-le dans les paramètres du navigateur.
                  </div>
                )}
                {isRecording ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div className="lt-recording-indicator">
                      <span className="lt-recording-dot" />
                      Enregistrement en cours
                    </div>
                    <div className="lt-recording-timer">{formatDuration(recordingSeconds)}</div>
                    <button
                      type="button"
                      className="lt-btn lt-btn-danger"
                      onClick={stopRecording}
                    >
                      ■ Arrêter l'enregistrement
                    </button>
                  </div>
                ) : (
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="lt-btn lt-btn-primary"
                      onClick={() => void startRecording()}
                      disabled={isStartingRecording}
                    >
                      {isStartingRecording ? <Loader2 size={15} className="lt-spinner" /> : <Mic size={15} />}
                      {isStartingRecording ? 'Démarrage…' : 'Démarrer l\'enregistrement'}
                    </button>
                  </div>
                )}

                {/* Preview */}
                {audioPreview && !isRecording && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div className="lt-media-player">
                      <audio controls preload="auto" src={audioPreview} style={{ width: '100%' }} />
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        type="button"
                        className="lt-btn lt-btn-primary"
                        onClick={() => void handleSaveRecording()}
                        disabled={audioLoading}
                      >
                        {audioLoading ? <Loader2 size={15} className="lt-spinner" /> : <CheckCircle2 size={15} />}
                        Sauvegarder
                      </button>
                      <button
                        type="button"
                        className="lt-btn lt-btn-secondary"
                        onClick={cancelRecording}
                        disabled={audioLoading}
                      >
                        <X size={15} />
                        Annuler
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <hr className="lt-divider" />
              <p className="lt-label" style={{ marginBottom: 4 }}>Ou importez un fichier audio</p>
              {audioFileError && (
                <div className="lt-alert lt-alert-error">
                  <AlertCircle size={15} />
                  {audioFileError}
                </div>
              )}
              <div
                className="lt-upload-zone"
                onClick={() => audioFileRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') audioFileRef.current?.click() }}
              >
                <div className="lt-upload-icon">
                  {audioLoading ? <Loader2 size={22} className="lt-spinner" /> : <Music size={22} />}
                </div>
                <div className="lt-upload-label">{audioLoading ? 'Upload en cours…' : 'Importer un fichier audio'}</div>
                <div className="lt-upload-hint">MP3, WAV, OGG, M4A, FLAC — max. 10 Mo</div>
              </div>
              <input
                ref={audioFileRef}
                type="file"
                accept="audio/*,.mp3,.wav,.ogg,.m4a,.flac,.aac,.opus,.webm"
                style={{ display: 'none' }}
                onChange={handleAudioFileImport}
                disabled={audioLoading}
              />
            </div>
          )}

          {/* Video tab */}
          {addTab === 'video' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="lt-form-group">
                <label className="lt-label" htmlFor="video-title">Titre (optionnel)</label>
                <input
                  id="video-title"
                  type="text"
                  className="lt-input"
                  placeholder="Titre de la vidéo…"
                  value={videoTitle}
                  onChange={(e) => setVideoTitle(e.target.value)}
                />
              </div>
              {videoError && (
                <div className="lt-alert lt-alert-error">
                  <AlertCircle size={15} />
                  {videoError}
                </div>
              )}
              <div
                className="lt-upload-zone"
                onClick={() => videoInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') videoInputRef.current?.click() }}
              >
                <div className="lt-upload-icon">
                  {videoLoading ? <Loader2 size={22} className="lt-spinner" /> : <Video size={22} />}
                </div>
                <div className="lt-upload-label">{videoLoading ? 'Upload vidéo en cours…' : 'Importer une vidéo'}</div>
                <div className="lt-upload-hint">MP4, MOV, AVI, MKV, WebM — max. 50 Mo</div>
              </div>
              <input
                ref={videoInputRef}
                type="file"
                accept="video/mp4,video/quicktime,video/avi,video/x-msvideo,video/x-matroska,video/webm,.mp4,.mov,.avi,.mkv,.webm"
                style={{ display: 'none' }}
                onChange={onVideoChange}
                disabled={videoLoading}
              />
            </div>
          )}
        </div>
      )}

      {/* Partner slot */}
      <PartnerExtensionSlot location="memories_toolbar" contextData={{ filterType, searchQuery }} />

      {/* Memories list */}
      {refreshing && (
        <div style={{ textAlign: 'center', padding: 48, color: 'var(--lt-text-muted)' }}>
          <Loader2 size={28} className="lt-spinner" style={{ margin: '0 auto 12px', display: 'block' }} />
          Chargement des souvenirs…
        </div>
      )}

      {!refreshing && filteredMemories.length === 0 && (
        <EmptyState
          icon={<Sparkles size={28} />}
          title={searchQuery || filterType !== 'all' ? 'Aucun résultat' : 'Aucun souvenir encore'}
          description={
            searchQuery
              ? `Aucun souvenir ne correspond à "${searchQuery}".`
              : filterType !== 'all'
              ? `Vous n'avez pas encore de souvenirs de type "${filterType}".`
              : 'Commencez par ajouter une note, une image, un audio ou une vidéo.'
          }
        />
      )}

      {!refreshing && filteredMemories.length > 0 && (
        <div className="lt-memories-grid">
          {filteredMemories.map((memory) => (
            <MemoryCard
              key={memory.id}
              memory={memory}
              aiLoading={aiLoadingId === memory.id}
              analyzing={analyzingIds.includes(memory.id)}
              onAnalyze={() => void analyzeExistingMemory(memory.id)}
              onDelete={() => setDeleteId(memory.id)}
              onSummarize={memory.type !== 'video' ? () => void handleSummarize(memory) : undefined}
              onClassify={() => void handleClassify(memory)}
            />
          ))}
        </div>
      )}

      {/* Delete confirmation modal */}
      {deleteId && (
        <ConfirmModal
          open
          title="Supprimer ce souvenir ?"
          message="Cette action est irréversible. Le souvenir sera définitivement supprimé de Firestore et de Cloudinary."
          confirmLabel="Supprimer"
          loading={deleteLoading}
          onConfirm={() => void handleDelete()}
          onCancel={() => setDeleteId(null)}
        />
      )}
    </div>
  )
}
