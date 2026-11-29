import type { DeviceModelStatus } from "../types";

/** Orbe animée : reflète en direct où l'IA s'exécute (appareil ou Cloud). */
export function AiOrb({
  status,
  checking = false,
  size = 96,
}: {
  status: DeviceModelStatus;
  checking?: boolean;
  size?: number;
}) {
  const tone = checking
    ? "checking"
    : status.isReady
      ? "local"
      : status.isDownloading
        ? "downloading"
        : "cloud";

  return (
    <div
      className={`lt-orb lt-orb-${tone}`}
      style={{ width: size, height: size }}
      role="img"
      aria-label={
        tone === "local" ? "IA locale active" : "IA Cloud active"
      }
    >
      <span className="lt-orb-ring" />
      <span className="lt-orb-ring lt-orb-ring-2" />
      <span className="lt-orb-core" />
    </div>
  );
}
