import {
  AlertTriangle,
  CheckCircle2,
  CloudOff,
  FileText,
  RefreshCw,
  Sparkles,
  UploadCloud,
  Wifi,
  X,
} from "lucide-react";
import { useOfflineSync } from "./useOfflineSync";
import { useMemories } from "../memories/useMemories";

interface OfflineSyncPanelProps {
  open: boolean;
  onClose: () => void;
}

export function OfflineSyncPanel({ open, onClose }: OfflineSyncPanelProps) {
  const {
    isOnline,
    isSyncing,
    pendingUploads,
    pendingAnalyses,
    completedUploadsCount,
    lastSyncAt,
    syncNow,
    retryAll,
  } = useOfflineSync();
  const { memories } = useMemories();

  if (!open) return null;

  const pendingNotesCount = memories.filter(
    (m) => m.type === "note" && m.hasPendingWrites
  ).length;
  const failedUploads = pendingUploads.filter((j) => j.status === "FAILED");
  const failedAnalyses = pendingAnalyses.filter((j) => j.status === "FAILED");
  const failedCount = failedUploads.length + failedAnalyses.length;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 60,
        background: "rgba(10, 12, 20, 0.55)",
        backdropFilter: "blur(6px)",
        display: "flex",
        justifyContent: "flex-end",
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: "min(420px, 95vw)",
          height: "100%",
          background: "var(--lt-surface, #141824)",
          color: "var(--lt-text, #f3f4f6)",
          borderLeft: "1px solid rgba(255,255,255,0.1)",
          padding: "1.25rem",
          overflowY: "auto",
          display: "flex",
          flexDirection: "column",
          gap: "1rem",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
            {isOnline ? <Wifi size={18} color="#22c55e" /> : <CloudOff size={18} color="#f59e0b" />}
            <h3 style={{ margin: 0, fontSize: "1.05rem" }}>
              {isOnline ? "Synchronisation" : "OFFLINE MODE"}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            style={{
              background: "transparent",
              border: "none",
              color: "inherit",
              cursor: "pointer",
              padding: "0.25rem",
            }}
          >
            <X size={18} />
          </button>
        </div>

        {!isOnline && (
          <div
            style={{
              padding: "0.75rem",
              borderRadius: "10px",
              background: "rgba(245, 158, 11, 0.14)",
              border: "1px solid rgba(245, 158, 11, 0.35)",
              fontSize: "0.875rem",
            }}
          >
            <strong>OFFLINE MODE</strong> — Your memories are safely stored on this device.
          </div>
        )}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "0.65rem",
            fontSize: "0.85rem",
          }}
        >
          <div style={{ padding: "0.75rem", borderRadius: "10px", background: "rgba(255,255,255,0.04)" }}>
            <div style={{ opacity: 0.7, display: "flex", alignItems: "center", gap: "0.35rem" }}>
              <FileText size={14} /> Notes en attente
            </div>
            <strong style={{ fontSize: "1.25rem" }}>{pendingNotesCount}</strong>
          </div>

          <div style={{ padding: "0.75rem", borderRadius: "10px", background: "rgba(255,255,255,0.04)" }}>
            <div style={{ opacity: 0.7, display: "flex", alignItems: "center", gap: "0.35rem" }}>
              <UploadCloud size={14} /> PDFs en attente
            </div>
            <strong style={{ fontSize: "1.25rem" }}>{pendingUploads.length}</strong>
          </div>

          <div style={{ padding: "0.75rem", borderRadius: "10px", background: "rgba(255,255,255,0.04)" }}>
            <div style={{ opacity: 0.7, display: "flex", alignItems: "center", gap: "0.35rem" }}>
              <Sparkles size={14} /> Analyses IA
            </div>
            <strong style={{ fontSize: "1.25rem" }}>{pendingAnalyses.length}</strong>
          </div>

          <div style={{ padding: "0.75rem", borderRadius: "10px", background: "rgba(255,255,255,0.04)" }}>
            <div style={{ opacity: 0.7, display: "flex", alignItems: "center", gap: "0.35rem" }}>
              <CheckCircle2 size={14} color="#22c55e" /> Uploads réussis
            </div>
            <strong style={{ fontSize: "1.25rem" }}>{completedUploadsCount}</strong>
          </div>
        </div>

        <div style={{ fontSize: "0.8rem", opacity: 0.75, display: "flex", justifyContent: "space-between" }}>
          <span>Échecs : {failedCount}</span>
          <span>
            Dernière synchro :{" "}
            {lastSyncAt ? new Date(lastSyncAt).toLocaleTimeString() : "Jamais"}
          </span>
        </div>

        <div style={{ display: "flex", gap: "0.5rem" }}>
          <button
            type="button"
            disabled={!isOnline || isSyncing}
            onClick={() => void syncNow()}
            className="lt-btn lt-btn-primary"
            style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: "0.4rem" }}
          >
            <RefreshCw size={15} />
            {isSyncing ? "Synchronisation…" : "Synchroniser"}
          </button>
          {failedCount > 0 && (
            <button
              type="button"
              onClick={() => void retryAll()}
              className="lt-btn"
              style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}
            >
              <AlertTriangle size={15} />
              Réessayer ({failedCount})
            </button>
          )}
        </div>

        {pendingUploads.length > 0 && (
          <div>
            <h4 style={{ margin: "0.5rem 0", fontSize: "0.9rem" }}>Uploads en file d'attente</h4>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              {pendingUploads.map((job) => (
                <div
                  key={job.id}
                  style={{
                    padding: "0.65rem",
                    borderRadius: "8px",
                    background: "rgba(255,255,255,0.04)",
                    fontSize: "0.82rem",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 600 }}>
                    <span>{job.filename}</span>
                    <span>{job.status}</span>
                  </div>
                  {job.error && (
                    <div style={{ color: "#f87171", marginTop: "0.25rem" }}>{job.error}</div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {pendingAnalyses.length > 0 && (
          <div>
            <h4 style={{ margin: "0.5rem 0", fontSize: "0.9rem" }}>Analyses IA en attente</h4>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
              {pendingAnalyses.map((job) => (
                <div
                  key={job.id}
                  style={{
                    padding: "0.65rem",
                    borderRadius: "8px",
                    background: "rgba(255,255,255,0.04)",
                    fontSize: "0.82rem",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 600 }}>
                    <span>{job.memorySnapshot.title || "Souvenir"}</span>
                    <span>{job.status}</span>
                  </div>
                  {job.error && (
                    <div style={{ color: "#fbbf24", marginTop: "0.25rem" }}>{job.error}</div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
