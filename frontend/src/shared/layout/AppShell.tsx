import { useCallback, useEffect, useState, type ReactNode } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  BookOpen,
  Brain,
  Clock,
  CloudOff,
  Command,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  Moon,
  Search,
  ShieldCheck,
  Sun,
  Wifi,
} from "lucide-react";
import { useAuth } from "../../features/auth/useAuth";
import { useToast } from "../toast/useToast";
import { useTheme } from "../hooks/useTheme";
import { useHybridAI } from "../../ai/useHybridAI";
import { useOfflineSync } from "../../features/offline/useOfflineSync";
import { PartnerExtensionSlot } from "../../features/partner/PartnerExtensionSlot";
import { AiOrb } from "../ui/AiOrb";
import { CommandPalette } from "./CommandPalette";
import { OfflineSyncPanel } from "../../features/offline/OfflineSyncPanel";

const NAV_ITEMS = [
  { path: "/", label: "Tableau de bord", short: "Accueil", icon: LayoutDashboard },
  { path: "/memories", label: "Mes souvenirs", short: "Souvenirs", icon: Clock },
  { path: "/story", label: "Mon histoire", short: "Histoire", icon: BookOpen },
  { path: "/assistant", label: "Assistant IA", short: "Assistant", icon: MessageCircle },
  { path: "/account", label: "Compte", short: "Compte", icon: ShieldCheck },
];

const ROUTE_TITLES: Record<string, string> = {
  "/": "Tableau de bord",
  "/memories": "Mes souvenirs",
  "/story": "Mon histoire",
  "/assistant": "Assistant IA hybride",
  "/account": "Compte",
};

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const { theme, toggleTheme } = useTheme();
  const { deviceStatus, checkingStatus } = useHybridAI();
  const { isOnline, pendingUploads, pendingAnalyses } = useOfflineSync();
  const location = useLocation();
  const navigate = useNavigate();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [syncPanelOpen, setSyncPanelOpen] = useState(false);
  const pendingTotal = pendingUploads.length + pendingAnalyses.length;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        // Phase de capture : prioritaire sur le raccourci de Vite DevTools en développement.
        event.preventDefault();
        event.stopImmediatePropagation();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  const handleLogout = useCallback(async () => {
    try {
      await logout();
      showToast({ type: "info", message: "Vous êtes déconnecté de Life Trace." });
      navigate("/auth", { replace: true });
    } catch {
      showToast({ type: "error", message: "Impossible de fermer la session pour le moment." });
    }
  }, [logout, navigate, showToast]);

  const closePalette = useCallback(() => setPaletteOpen(false), []);
  const pageTitle = ROUTE_TITLES[location.pathname] || "Life Trace";
  const initial = (user?.email ?? "?").charAt(0).toUpperCase();
  const aiLabel = checkingStatus
    ? "Vérification…"
    : deviceStatus.isReady
      ? "Local · Gemini Nano"
      : "Cloud · Gemini";

  return (
    <div className="lt-shell">
      <div className="lt-aurora" aria-hidden="true">
        <span /><span /><span />
      </div>

      <aside className="lt-sidebar">
        <div className="lt-sidebar-inner">
          <div className="lt-brand">
            <div className="lt-brand-icon"><Brain size={22} /></div>
            <div>
              <h2>Life Trace</h2>
            </div>
          </div>

          <button type="button" className="lt-search-trigger" onClick={() => setPaletteOpen(true)}>
            <Search size={15} />
            <span>Rechercher…</span>
            <kbd><Command size={11} />K</kbd>
          </button>

          <nav className="lt-nav" aria-label="Navigation principale">
            {NAV_ITEMS.map(({ path, label, icon: Icon }) => (
              <NavLink
                key={path}
                to={path}
                end={path === "/"}
                className={({ isActive }) => `lt-nav-item ${isActive ? "active" : ""}`}
              >
                <Icon size={18} />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>

          <PartnerExtensionSlot location="sidebar_bottom" />

          <div className="lt-sidebar-spacer" />

          <button
            type="button"
            className="lt-ai-chip"
            onClick={() => navigate("/assistant")}
            title="Ouvrir l'assistant IA"
          >
            <AiOrb status={deviceStatus} checking={checkingStatus} size={34} />
            <span>
              <strong>{aiLabel}</strong>
            </span>
          </button>
        </div>
      </aside>

      <div className="lt-main">
        <header className="lt-topbar">
          <div className="lt-topbar-left">
            <div className="lt-mobile-brand"><Brain size={18} /></div>
            <div className="lt-breadcrumb">
              <span className="lt-breadcrumb-root">Life Trace</span>
              <span aria-hidden="true">/</span>
              <strong>{pageTitle}</strong>
            </div>
          </div>

          <div className="lt-topbar-right">
            <button
              type="button"
              className="lt-icon-btn lt-mobile-search"
              onClick={() => setPaletteOpen(true)}
              aria-label="Rechercher"
            >
              <Search size={17} />
            </button>
            <button
              type="button"
              className="lt-icon-btn"
              onClick={() => setSyncPanelOpen(true)}
              aria-label="État de synchronisation"
              title={isOnline ? "En ligne · Synchronisation" : "Hors-ligne · Synchronisation"}
              style={{ position: "relative" }}
            >
              {isOnline ? <Wifi size={17} color="#22c55e" /> : <CloudOff size={17} color="#f59e0b" />}
              {pendingTotal > 0 && (
                <span
                  style={{
                    position: "absolute",
                    top: -4,
                    right: -4,
                    background: "#f59e0b",
                    color: "#000",
                    borderRadius: "999px",
                    fontSize: "0.65rem",
                    fontWeight: 700,
                    padding: "0 4px",
                    lineHeight: "14px",
                  }}
                >
                  {pendingTotal}
                </span>
              )}
            </button>
            <button
              type="button"
              className="lt-icon-btn"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Passer en thème clair" : "Passer en thème sombre"}
              title={theme === "dark" ? "Thème clair" : "Thème sombre"}
            >
              {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
            </button>
            <div className="lt-user-pill" title={user?.email || ""}>
              <span className="lt-avatar">{initial}</span>
              <span className="lt-user-email">{user?.email}</span>
            </div>
            <button
              type="button"
              className="lt-icon-btn"
              onClick={() => void handleLogout()}
              aria-label="Se déconnecter"
              title="Se déconnecter"
            >
              <LogOut size={17} />
            </button>
          </div>
        </header>

        {!isOnline && (
          <div
            role="status"
            style={{
              margin: "0 1.25rem 0.75rem",
              padding: "0.65rem 1rem",
              borderRadius: "10px",
              background: "rgba(245, 158, 11, 0.15)",
              border: "1px solid rgba(245, 158, 11, 0.4)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "0.75rem",
              fontSize: "0.875rem",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <CloudOff size={16} color="#f59e0b" />
              <span>
                <strong>OFFLINE MODE</strong> — Your memories are safely stored on this device.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSyncPanelOpen(true)}
              style={{
                background: "transparent",
                border: "1px solid rgba(245, 158, 11, 0.5)",
                color: "inherit",
                borderRadius: "6px",
                padding: "0.25rem 0.6rem",
                cursor: "pointer",
                fontSize: "0.8rem",
              }}
            >
              Synchronisation ({pendingTotal})
            </button>
          </div>
        )}

        <main className="lt-content">
          <div key={location.pathname} className="lt-page-transition">
            {children}
          </div>
        </main>
      </div>

      <nav className="lt-bottom-nav" aria-label="Navigation mobile">
        {NAV_ITEMS.map(({ path, short, icon: Icon }) => (
          <NavLink
            key={path}
            to={path}
            end={path === "/"}
            className={({ isActive }) => `lt-bottom-item ${isActive ? "active" : ""}`}
          >
            <Icon size={20} />
            <span>{short}</span>
          </NavLink>
        ))}
      </nav>

      <CommandPalette
        open={paletteOpen}
        onClose={closePalette}
        theme={theme}
        onToggleTheme={toggleTheme}
        onLogout={() => void handleLogout()}
      />
      <OfflineSyncPanel
        open={syncPanelOpen}
        onClose={() => setSyncPanelOpen(false)}
      />
    </div>
  );
}
