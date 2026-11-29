import { createContext } from "react";
import type { ToastItem, ToastType } from "../types";

export interface ToastContextValue {
  toasts: ToastItem[];
  showToast: (options: {
    type: ToastType;
    message: string;
    title?: string;
    durationMs?: number;
  }) => void;
  dismissToast: (id: string) => void;
}

export const ToastContext = createContext<ToastContextValue | null>(null);
