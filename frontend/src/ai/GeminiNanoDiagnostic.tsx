import { useState } from "react";
import { askLifeTrace } from "./hybridAi.service";

interface DiagnosticReport {
  chromeVersion: string;
  hasLanguageModel: boolean;
  availabilityRaw: string | null;
  directCreateOk: boolean;
  directPromptResult: string | null;
  directError: string | null;
  onlyOnDevice: { ok: boolean; source?: string; text?: string; error?: string } | null;
  onlyInCloud: { ok: boolean; source?: string; text?: string; error?: string } | null;
  preferOnDevice: { ok: boolean; source?: string; text?: string; error?: string } | null;
}

const TEST_OPTIONS = {
  expectedInputs: [{ type: "text" as const, languages: ["fr"] }],
  expectedOutputs: [{ type: "text" as const, languages: ["fr"] }],
};

export function GeminiNanoDiagnostic() {
  const [running, setRunning] = useState(false);
  const [report, setReport] = useState<DiagnosticReport | null>(null);

  const runDiagnostic = async () => {
    setRunning(true);
    const uaMatch = navigator.userAgent.match(/Chrome\/([\d.]+)/);
    const chromeVersion = uaMatch ? uaMatch[1] : navigator.userAgent;

    const g = globalThis as typeof globalThis & {
      LanguageModel?: {
        availability?: (opts?: unknown) => Promise<string>;
        create?: (opts?: unknown) => Promise<{
          prompt: (input: string) => Promise<string>;
          destroy?: () => void;
        }>;
      };
    };

    const api = g.LanguageModel;
    const hasLanguageModel = Boolean(api);
    let availabilityRaw: string | null = null;
    let directCreateOk = false;
    let directPromptResult: string | null = null;
    let directError: string | null = null;

    if (api?.availability) {
      try {
        availabilityRaw = await api.availability(TEST_OPTIONS);
      } catch (err) {
        directError = `availability() : ${err instanceof Error ? err.message : String(err)}`;
      }
    }

    if (api?.create) {
      try {
        const session = await api.create(TEST_OPTIONS);
        directCreateOk = true;
        directPromptResult = await session.prompt("Dis bonjour en français en une phrase.");
        session.destroy?.();
      } catch (err) {
        directError = `create()/prompt() : ${err instanceof Error ? err.message : String(err)}`;
      }
    }

    const testMode = async (
      mode: "only_on_device" | "only_in_cloud" | "prefer_on_device"
    ) => {
      try {
        const res = await askLifeTrace("Dis bonjour en français en une phrase.", { mode });
        return { ok: true, source: res.source, text: res.text.slice(0, 120) };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : String(err) };
      }
    };

    const [onlyOnDevice, onlyInCloud, preferOnDevice] = await Promise.all([
      testMode("only_on_device"),
      testMode("only_in_cloud"),
      testMode("prefer_on_device"),
    ]);

    setReport({
      chromeVersion,
      hasLanguageModel,
      availabilityRaw,
      directCreateOk,
      directPromptResult,
      directError,
      onlyOnDevice,
      onlyInCloud,
      preferOnDevice,
    });
    setRunning(false);
  };

  return (
    <section
      style={{
        marginTop: "1.5rem",
        padding: "1rem",
        borderRadius: "12px",
        border: "1px solid rgba(255,255,255,0.12)",
        background: "rgba(255,255,255,0.03)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "1rem" }}>
        <div>
          <h3 style={{ margin: 0, fontSize: "1rem" }}>Diagnostic Gemini Nano</h3>
        </div>
        <button
          type="button"
          className="lt-btn lt-btn-primary"
          disabled={running}
          onClick={() => void runDiagnostic()}
        >
          {running ? "Test en cours…" : "Lancer le diagnostic"}
        </button>
      </div>

      {report && (
        <pre
          style={{
            marginTop: "1rem",
            padding: "0.75rem",
            borderRadius: "8px",
            background: "rgba(0,0,0,0.35)",
            fontSize: "0.78rem",
            overflowX: "auto",
            whiteSpace: "pre-wrap",
          }}
        >
          {JSON.stringify(report, null, 2)}
        </pre>
      )}
    </section>
  );
}
