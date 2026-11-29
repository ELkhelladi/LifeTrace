import { AlertTriangle, Loader2 } from "lucide-react";

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = "Supprimer",
  cancelLabel = "Annuler",
  loading = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;

  return (
    <div
      className="lt-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      onClick={loading ? undefined : onCancel}
    >
      <div
        className="lt-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="lt-modal-header">
          <div className="lt-modal-icon">
            <AlertTriangle size={20} />
          </div>
          <div>
            <h3 id="confirm-modal-title">{title}</h3>
            <p>{message}</p>
          </div>
        </div>

        <div className="lt-modal-actions">
          <button
            type="button"
            className="lt-btn lt-btn-secondary"
            onClick={onCancel}
            disabled={loading}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className="lt-btn lt-btn-danger"
            onClick={onConfirm}
            disabled={loading}
          >
            {loading && <Loader2 size={16} className="spin" />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
