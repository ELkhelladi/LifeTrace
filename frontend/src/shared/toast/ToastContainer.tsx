import {
  AlertCircle,
  CheckCircle2,
  Info,
  AlertTriangle,
  X,
} from "lucide-react";
import { useToast } from "./useToast";

export function ToastContainer() {
  const { toasts, dismissToast } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div
      className="lt-toast-stack"
      role="status"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.type === "success"
            ? CheckCircle2
            : toast.type === "error"
              ? AlertCircle
              : toast.type === "warning"
                ? AlertTriangle
                : Info;

        return (
          <div
            key={toast.id}
            className={`lt-toast lt-toast-${toast.type}`}
          >
            <Icon size={18} className="lt-toast-icon" />
            <div className="lt-toast-body">
              {toast.title && <strong>{toast.title}</strong>}
              <p>{toast.message}</p>
            </div>
            <button
              type="button"
              className="lt-toast-close"
              onClick={() => dismissToast(toast.id)}
              aria-label="Fermer la notification"
            >
              <X size={15} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
