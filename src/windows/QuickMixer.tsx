import { useI18n } from "@/lib/useI18n";
import { useEffect, useRef, useState } from "react";
import {
  AudioLines,
  ChevronRight,
  Pin,
  PinOff,
  X,
} from "lucide-react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { api } from "@/lib/ipc";
import { useStore, visibleApps } from "@/lib/store";
import type { AppInfo } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AppIcon } from "@/components/AppIcon";
import { MuteButton } from "@/components/MuteButton";
import { VolumeSlider } from "@/components/ui/slider";
import { VolumeLevelIcon } from "@/components/VolumeLevelIcon";
import { DevicePicker } from "@/components/DevicePicker";
import { QuickSwitchButton } from "@/components/QuickSwitchButton";
import { useAppContextMenu } from "@/components/AppContextMenu";
import { MiniTooltip } from "@/components/MiniTooltip";

function IconBtn({
  label,
  hint,
  onClick,
  active,
  danger,
  className,
  children,
}: {
  label: string;
  hint?: string;
  onClick: () => void;
  active?: boolean;
  danger?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <MiniTooltip label={label} hint={hint}>
      <button
        type="button"
        aria-label={label}
        onClick={onClick}
        data-active={active ? "true" : undefined}
        data-danger={danger ? "true" : undefined}
        className={cn("mini-btn", className)}
      >
        {children}
      </button>
    </MiniTooltip>
  );
}

function QuickRow({ app }: { app: AppInfo }) {
  const { t } = useI18n();
  const icons = useStore((s) => s.icons);
  const setAppVolume = useStore((s) => s.setAppVolume);
  const toggleAppMute = useStore((s) => s.toggleAppMute);
  const setAppDevice = useStore((s) => s.setAppDevice);
  const icon = icons[app.id] ?? app.icon;
  const level = useStore((s) => s.levels[app.id] ?? app.peak);
  const { onContextMenu, menu } = useAppContextMenu(app);

  return (
    <div
      onContextMenu={onContextMenu}
      className="group flex h-10 items-center gap-2 rounded-lg px-2 transition-colors hover:bg-accent/40"
    >
      {menu}
      <AppIcon
        appId={app.id}
        name={app.display_name}
        icon={icon}
        className="h-6 w-6 shrink-0 rounded-md"
      />
      <div className="w-[84px] min-w-0 shrink-0 truncate text-[12px] font-medium text-foreground/95" title={app.display_name}>
        {app.display_name}
      </div>

      <DevicePicker
        compact
        value={app.routed_device}
        onSelect={(id) => setAppDevice(app.id, id)}
        align="start"
        className="h-6 w-6 shrink-0 p-0 border-none bg-transparent hover:bg-accent/80 text-muted-foreground hover:text-foreground"
        header={{
          title: t("Select Output Device"),
          subtitle: `${app.display_name} · ${t("Routing")}`,
        }}
      />

      <div className="min-w-0 flex-1">
        <VolumeSlider
          value={[app.volume]}
          min={0}
          max={100}
          step={1}
          muted={app.mute}
          peak={level}
          onValueChange={(v) => setAppVolume(app.id, v[0])}
        />
      </div>
      <span
        className={cn(
          "w-7 shrink-0 text-right text-[11px] font-semibold tabular-nums",
          app.mute ? "text-muted-foreground" : "text-foreground",
        )}
      >
        {Math.round(app.volume)}%
      </span>
      <MuteButton
        muted={app.mute}
        onToggle={() => toggleAppMute(app.id)}
        size="sm"
        className="h-6 w-6 shrink-0"
      />
    </div>
  );
}

export function QuickMixer() {
  const { t } = useI18n();
  const init = useStore((s) => s.init);
  const apps = useStore((s) => s.apps);
  const sort = useStore((s) => s.settings.sort);
  const sortDir = useStore((s) => s.settings.sort_dir ?? "desc");
  const customOrder = useStore((s) => s.settings.custom_order ?? []);
  const playingIdsKey = useStore((s) =>
    Object.keys(s.levels)
      .filter((k) => k !== "__master" && s.levels[k] > 0.004)
      .sort()
      .join("|"),
  );
  const master = useStore((s) => s.master);
  const setMasterVolume = useStore((s) => s.setMasterVolume);
  const toggleMasterMute = useStore((s) => s.toggleMasterMute);
  const defaultDeviceId = useStore((s) => s.defaultDeviceId);
  const setDefaultDevice = useStore((s) => s.setDefaultDevice);
  const masterPeak = useStore((s) => s.levels["__master"] ?? 0);
  const [pinned, setPinned] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const masterRef = useRef<HTMLElement>(null);
  const listContentRef = useRef<HTMLDivElement>(null);
  const footerRef = useRef<HTMLElement>(null);
  const lastHeightRef = useRef(0);

  useEffect(() => {
    void init();
  }, [init]);

  useEffect(() => {
    const un = (e: KeyboardEvent) => {
      if (e.key === "Escape") void api.hideQuickMixer();
    };
    window.addEventListener("keydown", un);
    return () => window.removeEventListener("keydown", un);
  }, []);

  useEffect(() => {
    let raf = 0;
    const measure = () => {
      const header = headerRef.current;
      const master = masterRef.current;
      const content = listContentRef.current;
      const footer = footerRef.current;
      if (!header || !master || !content || !footer) return;
      const listWrap = content.parentElement;
      const style = listWrap ? window.getComputedStyle(listWrap) : null;
      const pad = style
        ? parseFloat(style.paddingTop) + parseFloat(style.paddingBottom)
        : 12;
      const chrome =
        header.offsetHeight + master.offsetHeight + footer.offsetHeight;
      const desired = Math.ceil(chrome + content.offsetHeight + pad);
      const height = Math.max(180, Math.min(620, desired));
      if (Math.abs(height - lastHeightRef.current) >= 1) {
        lastHeightRef.current = height;
        void api.resizeQuickMixer(height);
      }
    };
    const schedule = () => {
      window.cancelAnimationFrame(raf);
      raf = window.requestAnimationFrame(measure);
    };
    schedule();
    const observer = new ResizeObserver(schedule);
    if (listContentRef.current) observer.observe(listContentRef.current);
    window.addEventListener("resize", schedule);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", schedule);
      window.cancelAnimationFrame(raf);
    };
  }, []);

  const togglePin = () => {
    const next = !pinned;
    setPinned(next);
    void api.setQuickPinned(next);
    void getCurrentWindow().setAlwaysOnTop(next);
  };

  const playingIds = playingIdsKey ? playingIdsKey.split("|") : [];
  const rows = visibleApps(
    apps,
    "",
    sort,
    sortDir,
    customOrder,
    playingIds,
  );

  return (
    <div className="flex h-full flex-col overflow-hidden bg-background text-foreground select-none">
      <header
        ref={headerRef}
        className="flex h-10 shrink-0 items-center gap-2 border-b border-border/70 px-3"
      >
        <div
          data-tauri-drag-region
          className="flex h-full min-w-0 flex-1 items-center gap-2"
        >
          <img
            src="/app-icon.png"
            alt={t("Mixero")}
            className="h-4 w-4 rounded-[3px] object-contain select-none pointer-events-none"
          />
          <span className="truncate text-[14px] font-semibold tracking-tight">
            {t("Mixero Mini")}
          </span>
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <QuickSwitchButton />
          <IconBtn
            label={pinned ? t("Unpin") : t("Keep on top")}
            hint={
              pinned
                ? t("Let the mini panel auto-close when clicking elsewhere")
                : t("Keep the mini panel open when clicking elsewhere")
            }
            active={pinned}
            onClick={togglePin}
          >
            {pinned ? (
              <PinOff className="h-4 w-4" />
            ) : (
              <Pin className="h-4 w-4" />
            )}
          </IconBtn>
          <IconBtn
            label={t("Close")}
            hint={t("Hide the mini panel")}
            danger
            onClick={() => void api.hideQuickMixer()}
          >
            <X className="h-4 w-4" />
          </IconBtn>
        </div>
      </header>

      <section ref={masterRef} className="shrink-0 border-b border-border/70 p-2.5">
        <div className="flex items-center gap-2">
          <DevicePicker
            compact
            value={defaultDeviceId}
            onSelect={(id) => {
              if (id) setDefaultDevice(id);
            }}
            align="start"
            className="h-7 w-[100px] text-[11.5px] px-2"
          />
          <VolumeLevelIcon
            volume={master.volume}
            muted={master.mute}
            className="shrink-0 text-muted-foreground"
          />
          <div className="min-w-0 flex-1">
            <VolumeSlider
              value={[master.volume]}
              min={0}
              max={100}
              step={1}
              muted={master.mute}
              peak={masterPeak}
              onValueChange={(v) => setMasterVolume(v[0])}
            />
          </div>
          <span
            className={cn(
              "w-8 shrink-0 text-right text-[11.5px] font-semibold tabular-nums",
              master.mute && "text-muted-foreground",
            )}
          >
            {Math.round(master.volume)}%
          </span>
          <MuteButton
            muted={master.mute}
            onToggle={toggleMasterMute}
            size="sm"
            className="h-6 w-6"
          />
        </div>
      </section>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5">
        <div ref={listContentRef} className="space-y-0.5">
          {rows.length === 0 ? (
            <div className="flex flex-col items-center px-4 py-8 text-center">
              <div className="text-[12.5px] font-medium text-foreground/80">
                {t("Nothing playing")}
              </div>
              <div className="mt-0.5 text-[11px] text-muted-foreground">
                {t("Apps making sound will show up here.")}
              </div>
            </div>
          ) : (
            rows.map((app) => <QuickRow key={app.id} app={app} />)
          )}
        </div>
      </div>

      <footer ref={footerRef} className="shrink-0 border-t border-border/70 p-1.5">
        <button
          onClick={() => void api.openMainMixer()}
          className="flex h-7 w-full items-center justify-between rounded-lg px-2 text-[12px] font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <div className="flex items-center gap-1.5">
            <AudioLines className="h-3.5 w-3.5 text-primary" />
            <span>{t("Open Full Mixer")}</span>
          </div>
          <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
        </button>
      </footer>
    </div>
  );
}
