import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  Clock,
  CornerDownLeft,
  FileText,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  Moon,
  Music,
  Search,
  ShieldCheck,
  StickyNote,
  Sparkles,
  Sun,
  Video,
} from "lucide-react";
import { useMemories } from "../../features/memories/useMemories";
import type { MemoryType } from "../types";
import type { Theme } from "../utils/theme";
import { formatDayLong, parseDateQuery } from "../utils/dateQuery";

interface PaletteItem {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon: ReactNode;
  run: () => void;
}

const TYPE_ICONS: Record<MemoryType, ReactNode> = {
  note: <StickyNote size={16} />,
  image: <ImageIcon size={16} />,
  pdf: <FileText size={16} />,
  audio: <Music size={16} />,
  video: <Video size={16} />,
};

export function CommandPalette({
  open,
  onClose,
  theme,
  onToggleTheme,
  onLogout,
}: {
  open: boolean;
  onClose: () => void;
  theme: Theme;
  onToggleTheme: () => void;
  onLogout: () => void;
}) {
  const navigate = useNavigate();
  const { memories } = useMemories();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
  }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();
    const go = (path: string, state?: unknown) => () => {
      navigate(path, state ? { state } : undefined);
      onClose();
    };

    const actions: PaletteItem[] = [
      { id: "nav-home", group: "Navigation", label: "Tableau de bord", icon: <LayoutDashboard size={16} />, run: go("/") },
      { id: "nav-memories", group: "Navigation", label: "Mes souvenirs", icon: <Clock size={16} />, run: go("/memories") },
      { id: "nav-story", group: "Navigation", label: "Mon histoire", icon: <BookOpen size={16} />, run: go("/story") },
      { id: "nav-assistant", group: "Navigation", label: "Assistant IA", icon: <MessageCircle size={16} />, run: go("/assistant") },
      { id: "nav-privacy", group: "Navigation", label: "Compte", icon: <ShieldCheck size={16} />, run: go("/account") },
      { id: "new-note", group: "Créer", label: "Nouvelle note", hint: "Écrire un souvenir", icon: <StickyNote size={16} />, run: go("/memories", { openAdd: "note" }) },
      { id: "new-audio", group: "Créer", label: "Enregistrer un audio", icon: <Music size={16} />, run: go("/memories", { openAdd: "audio" }) },
      { id: "new-file", group: "Créer", label: "Importer image ou PDF", icon: <ImageIcon size={16} />, run: go("/memories", { openAdd: "file" }) },
      {
        id: "theme",
        group: "Préférences",
        label: theme === "dark" ? "Passer en thème clair" : "Passer en thème sombre",
        icon: theme === "dark" ? <Sun size={16} /> : <Moon size={16} />,
        run: () => {
          onToggleTheme();
          onClose();
        },
      },
      { id: "logout", group: "Préférences", label: "Se déconnecter", icon: <LogOut size={16} />, run: () => { onClose(); onLogout(); } },
    ];

    const filteredActions = q
      ? actions.filter((item) => item.label.toLowerCase().includes(q))
      : actions;

    const memoryResults: PaletteItem[] = q
      ? memories
          .filter((memory) =>
            [memory.title, memory.summary ?? "", memory.category ?? "", ...(memory.tags ?? []),
              memory.type === "note" ? memory.content : ""]
              .join(" ")
              .toLowerCase()
              .includes(q)
          )
          .slice(0, 5)
          .map((memory) => ({
            id: `mem-${memory.id}`,
            group: "Souvenirs",
            label: memory.title || "Sans titre",
            hint: memory.category,
            icon: TYPE_ICONS[memory.type],
            run: go("/memories", { search: memory.title }),
          }))
      : [];

    const dayQuery = q ? parseDateQuery(query) : null;
    const story: PaletteItem[] = dayQuery
      ? [{
          id: "story-day",
          group: "Histoire",
          label: `Raconter la journée du ${formatDayLong(dayQuery)}`,
          icon: <BookOpen size={16} />,
          run: go("/story", { date: dayQuery }),
        }]
      : [];

    const ask: PaletteItem[] = q
      ? [{
          id: "ask-ai",
          group: "Assistant",
          label: `Demander à Life Trace : « ${query.trim()} »`,
          icon: <Sparkles size={16} />,
          run: go("/assistant", { prompt: query.trim() }),
        }]
      : [];

    return [...story, ...ask, ...memoryResults, ...filteredActions];
  }, [query, memories, theme, navigate, onClose, onToggleTheme, onLogout]);

  if (!open) return null;

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((index) => Math.min(index + 1, items.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      items[active]?.run();
    } else if (event.key === "Escape") {
      onClose();
    }
  };

  let lastGroup = "";

  return (
    <div className="lt-palette-backdrop" onMouseDown={onClose} role="presentation">
      <div
        className="lt-palette"
        role="dialog"
        aria-modal="true"
        aria-label="Palette de commandes"
        onMouseDown={(event) => event.stopPropagation()}
        onKeyDown={onKeyDown}
      >
        <div className="lt-palette-input">
          <Search size={18} />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => { setQuery(event.target.value); setActive(0); }}
            placeholder="Rechercher un souvenir, une page, ou poser une question…"
            aria-label="Rechercher"
          />
          <kbd>Esc</kbd>
        </div>

        <div className="lt-palette-list" role="listbox">
          {items.length === 0 && (
            <p className="lt-palette-empty">Aucun résultat.</p>
          )}
          {items.map((item, index) => {
            const showGroup = item.group !== lastGroup;
            lastGroup = item.group;
            return (
              <div key={item.id}>
                {showGroup && <p className="lt-palette-group">{item.group}</p>}
                <button
                  type="button"
                  role="option"
                  aria-selected={index === active}
                  className={`lt-palette-item ${index === active ? "active" : ""}`}
                  onMouseEnter={() => setActive(index)}
                  onClick={item.run}
                >
                  <span className="lt-palette-icon">{item.icon}</span>
                  <span className="lt-palette-label">{item.label}</span>
                  {item.hint && <span className="lt-palette-hint">{item.hint}</span>}
                  {index === active && <ArrowRight size={14} className="lt-palette-go" />}
                </button>
              </div>
            );
          })}
        </div>

        <div className="lt-palette-footer">
          <span><kbd>↑</kbd><kbd>↓</kbd> naviguer</span>
          <span><CornerDownLeft size={12} /> ouvrir</span>
          <span><kbd>⌘</kbd><kbd>K</kbd> fermer</span>
        </div>
      </div>
    </div>
  );
}
