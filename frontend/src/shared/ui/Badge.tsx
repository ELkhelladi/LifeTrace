import { Cloud, Cpu } from "lucide-react";
import type { ReactNode } from "react";
import type { AIInferenceSource } from "../types";

export function Badge({
  children,
  variant = "neutral",
}: {
  children: ReactNode;
  variant?: "neutral" | "violet" | "success" | "warning" | "danger" | "midnight";
}) {
  return <span className={`lt-badge lt-badge-${variant}`}>{children}</span>;
}

export function InferenceSourceBadge({
  source,
  durationMs,
}: {
  source: AIInferenceSource;
  durationMs?: number;
}) {
  const isLocal = source === "on_device";

  return (
    <span
      className={`lt-source-badge ${
        isLocal ? "lt-source-local" : "lt-source-cloud"
      }`}
      title={
        isLocal
          ? "Inférence exécutée localement sur cet appareil (Chrome Gemini Nano)"
          : "Inférence exécutée dans le Cloud via Gemini"
      }
    >
      {isLocal ? <Cpu size={13} /> : <Cloud size={13} />}
      <span>{isLocal ? "Local · Gemini Nano" : "Cloud · Gemini"}</span>
      {typeof durationMs === "number" && durationMs > 0 && (
        <span className="lt-source-time">· {durationMs} ms</span>
      )}
    </span>
  );
}
