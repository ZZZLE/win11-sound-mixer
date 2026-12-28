import { useI18n } from "@/lib/useI18n";
import { tCategory } from "@/lib/i18n";
import { memo, type DragEvent } from "react";
import { useStore } from "@/lib/store";
import type { AppInfo } from "@/lib/types";
import { cn } from "@/lib/utils";
import { GripVertical } from "lucide-react";
import { AppIcon } from "@/components/AppIcon";
import { AudioBars } from "@/components/AudioBars";
import { DevicePicker } from "@/components/DevicePicker";
import { VolumeSlider } from "@/components/ui/slider";
import { MuteButton } from "@/components/MuteButton";
import { useAppContextMenu } from "@/components/AppContextMenu";

interface ReorderProps {
  reorderable?: boolean;
  dragging?: boolean;
  dragOver?: boolean;
  onDragStart?: () => void;
  onDragEnd?: () => void;
  onDragOver?: (e: DragEvent<HTMLDivElement>) => void;
  onDrop?: (e: DragEvent<HTMLDivElement>) => void;
}

function DragHandle({
  exe,
  onDragStart,
  onDragEnd,
}: {
  exe: string;
  onDragStart?: () => void;
  onDragEnd?: () => void;
}) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      draggable
      aria-label={t("Drag to reorder")}
      title={t("Drag to reorder")}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", exe);
        onDragStart?.();
      }}
      onDragEnd={onDragEnd}
      onClick={(e) => e.preventDefault()}
      className="flex h-8 w-5 shrink-0 cursor-grab items-center justify-center rounded-md text-muted-foreground/55 transition-colors hover:bg-accent hover:text-foreground active:cursor-grabbing"
    >
      <GripVertical className="h-4 w-4" />
    </button>
  );
}

export const AppRow = memo(function AppRow({
  app,
  reorderable,
  dragging,
  dragOver,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDrop,
}: { app: AppInfo } & ReorderProps) {
  const { t } = useI18n();
  const icons = useStore((s) => s.icons);
  const setAppVolume = useStore((s) => s.setAppVolume);
  const toggleAppMute = useStore((s) => s.toggleAppMute);
  const setAppDevice = useStore((s) => s.setAppDevice);
  const icon = icons[app.id] ?? app.icon;
  const level = useStore((s) => s.levels[app.id] ?? app.peak);
  const { onContextMenu, menu } = useAppContextMenu(app);

  const volume = Math.round(app.volume);

  return (
    <div
      onContextMenu={onContextMenu}
      onDragOver={reorderable ? onDragOver : undefined}
      onDrop={reorderable ? onDrop : undefined}
      className={cn(
        "app-row group flex h-[52px] items-center gap-3 rounded-xl border border-border/70 bg-card px-3",
        "transition-colors hover:border-border hover:bg-elevated/50",
        dragging && "opacity-55",
        dragOver && "border-primary/60 ring-2 ring-primary/15",
      )}
    >
      {menu}
      <AppIcon
        appId={app.id}
        name={app.display_name}
        icon={icon}
        className="h-8 w-8 shrink-0 rounded-lg"
      />
      <div className="w-[180px] min-w-0 shrink-0">
        <div className="truncate text-[13px] font-medium leading-tight text-foreground/95">
          {app.display_name}
          {app.pid !== 0 && (
            <span className="ml-1.5 text-[10px] font-normal text-muted-foreground/70">
              {app.exe}
            </span>
          )}
        </div>
        <div className="truncate text-[11px] leading-tight text-muted-foreground">
          {tCategory(app.category)}
        </div>
      </div>

      <div className="hidden w-[60px] shrink-0 justify-center sm:flex">
        <AudioBars peak={level} active={app.active || level > 0.004} />
      </div>

      <div className="flex min-w-[120px] flex-1 items-center">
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
          "w-9 shrink-0 text-right text-[12px] font-semibold tabular-nums",
          app.mute ? "text-muted-foreground" : "text-foreground",
        )}
      >
        {volume}%
      </span>

      <MuteButton muted={app.mute} onToggle={() => toggleAppMute(app.id)} size="sm" />

      <DevicePicker
        compact
        value={app.routed_device}
        onSelect={(id) => setAppDevice(app.id, id)}
        className="hidden w-[124px] shrink-0 lg:inline-flex"
        header={{
          title: t("Output device"),
          subtitle: `${app.display_name} · ${t("Choose where this plays")}`,
        }}
      />
      {reorderable && (
        <DragHandle
          exe={app.exe}
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
        />
      )}
    </div>
  );
});

export const AppCard = memo(function AppCard({
  app,
  reorderable,
  dragging,
  dragOver,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDrop,
}: { app: AppInfo } & ReorderProps) {
  const { t } = useI18n();
  const icons = useStore((s) => s.icons);
  const setAppVolume = useStore((s) => s.setAppVolume);
  const toggleAppMute = useStore((s) => s.toggleAppMute);
  const setAppDevice = useStore((s) => s.setAppDevice);
  const icon = icons[app.id] ?? app.icon;
  const level = useStore((s) => s.levels[app.id] ?? app.peak);
  const { onContextMenu, menu } = useAppContextMenu(app);

  const volume = Math.round(app.volume);

  return (
    <div
      onContextMenu={onContextMenu}
      onDragOver={reorderable ? onDragOver : undefined}
      onDrop={reorderable ? onDrop : undefined}
      className={cn(
        "flex flex-col justify-between rounded-xl border border-border/70 bg-card p-3.5 transition-colors hover:border-border hover:bg-elevated/40",
        dragging && "opacity-55",
        dragOver && "border-primary/60 ring-2 ring-primary/15",
      )}
    >
      {menu}
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <AppIcon
            appId={app.id}
            name={app.display_name}
            icon={icon}
            className="h-8 w-8 shrink-0 rounded-lg"
          />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-medium leading-tight text-foreground/95">
              {app.display_name}
            </div>
            <div className="truncate text-[11px] leading-tight text-muted-foreground">
              {tCategory(app.category)}
            </div>
          </div>
        </div>
        <AudioBars
          peak={level}
          active={app.active || level > 0.004}
          className="shrink-0"
        />
      </div>

      <div className="my-3">
        <DevicePicker
          compact
          value={app.routed_device}
          onSelect={(id) => setAppDevice(app.id, id)}
          className="w-full"
          header={{
            title: t("Output device"),
            subtitle: `${app.display_name} · ${t("Choose where this plays")}`,
          }}
        />
      </div>

      <div className="flex items-center gap-2">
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
            "w-8 shrink-0 text-right text-[12px] font-semibold tabular-nums",
            app.mute ? "text-muted-foreground" : "text-foreground",
          )}
        >
          {volume}%
        </span>
        <MuteButton muted={app.mute} onToggle={() => toggleAppMute(app.id)} size="sm" />
        {reorderable && (
          <DragHandle
            exe={app.exe}
            onDragStart={onDragStart}
            onDragEnd={onDragEnd}
          />
        )}
      </div>
    </div>
  );
});
