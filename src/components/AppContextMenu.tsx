import { useEffect, useState, type MouseEvent as ReactMouseEvent } from "react";
import { createPortal } from "react-dom";
import { EyeOff } from "lucide-react";
import { useI18n } from "@/lib/useI18n";
import { useStore } from "@/lib/store";
import type { AppInfo } from "@/lib/types";

interface MenuPosition {
  x: number;
  y: number;
}

export function useAppContextMenu(app: AppInfo) {
  const { t } = useI18n();
  const excludeApp = useStore((s) => s.excludeApp);
  const [pos, setPos] = useState<MenuPosition | null>(null);

  useEffect(() => {
    if (!pos) return;
    const close = () => setPos(null);
    const onPointerDown = (e: PointerEvent) => {
      const el = e.target as HTMLElement | null;
      if (el?.closest("[data-app-context-menu]")) return;
      close();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("blur", close);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("blur", close);
      window.removeEventListener("resize", close);
    };
  }, [pos]);

  const onContextMenu = (e: ReactMouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const menuWidth = 190;
    const menuHeight = 88;
    const x = Math.min(e.clientX, window.innerWidth - menuWidth - 8);
    const y = Math.min(e.clientY, window.innerHeight - menuHeight - 8);
    setPos({ x: Math.max(8, x), y: Math.max(8, y) });
  };

  const menu = pos
    ? createPortal(
        <div
          data-app-context-menu
          style={{ left: pos.x, top: pos.y }}
          onContextMenu={(e) => e.preventDefault()}
          className="fixed z-[90] w-[190px] rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-pop outline-none animate-pop-in"
        >
          <button
            type="button"
            onClick={() => {
              setPos(null);
              void excludeApp(app);
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-destructive/15 hover:text-destructive"
          >
            <EyeOff className="h-3.5 w-3.5 shrink-0" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12.5px] font-medium">
                {t("Exclude from mixer")}
              </span>
              <span className="block truncate text-[10.5px] text-muted-foreground">
                {app.display_name}
              </span>
            </span>
          </button>
          <div className="mt-1 border-t border-border/60 px-2.5 pb-0.5 pt-1.5 text-[10.5px] leading-snug text-muted-foreground/75">
            {t("Manage exclusions in Settings")}
          </div>
        </div>,
        document.body,
      )
    : null;

  return { onContextMenu, menu };
}
