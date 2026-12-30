import { useI18n } from "@/lib/useI18n";
import { useState, type DragEvent } from "react";
import {
  AudioLines,
  AlertTriangle,
  RefreshCw,
  Pin,
  Settings,
  ChevronDown,
  ArrowDownNarrowWide,
  ArrowUpNarrowWide,
  List,
  LayoutGrid,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useStore, visibleApps, reorderCustomOrder } from "@/lib/store";
import type { SortMode } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  SearchInput,
  MenuSelect,
  type MenuOption,
} from "@/components/controls";
import { DevicePicker, DeviceIcon } from "@/components/DevicePicker";
import { AppRow, AppCard } from "@/components/AppRow";
import { VolumeSlider } from "@/components/ui/slider";
import { MuteButton } from "@/components/MuteButton";
import { Button } from "@/components/ui/button";

function SORT_OPTIONS(t: (s: string) => string): MenuOption[] { return [
  { value: "currently-playing", label: t("Currently Playing"), hint: t("Active apps first") },
  { value: "name", label: t("Application Name"), hint: t("Alphabetical order") },
  { value: "volume", label: t("Volume"), hint: t("Loudest first") },
  { value: "recently-active", label: t("Recently Active"), hint: t("Last played first") },
  { value: "custom", label: t("Custom"), hint: t("Drag to reorder") },
];
}

export function MixerPage() {
  const { t, tf } = useI18n();
  const apps = useStore((s) => s.apps);
  const search = useStore((s) => s.search);
  const setSearch = useStore((s) => s.setSearch);
  const sort = useStore((s) => s.settings.sort);
  const setSort = useStore((s) => s.setSort);
  const sortDir = useStore((s) => s.settings.sort_dir ?? "desc");
  const customOrder = useStore((s) => s.settings.custom_order ?? []);
  const setSortDir = useStore((s) => s.setSortDir);
  const setCustomOrder = useStore((s) => s.setCustomOrder);
  const gridView = useStore((s) => s.settings.grid_view);
  const patchSettings = useStore((s) => s.patchSettings);
  const pinned = useStore((s) => s.pinned);
  const setPinned = useStore((s) => s.setPinned);
  const setPage = useStore((s) => s.setPage);
  const refresh = useStore((s) => s.refresh);
  const playingIdsKey = useStore((s) =>
    Object.keys(s.levels)
      .filter((k) => k !== "__master" && s.levels[k] > 0.004)
      .sort()
      .join("|"),
  );
  const playingIds = playingIdsKey ? playingIdsKey.split("|") : [];

  const visible = visibleApps(
    apps,
    search,
    sort,
    sortDir,
    customOrder,
    playingIds,
  );
  const reorderable = sort === "custom";
  const [dragExe, setDragExe] = useState<string | null>(null);
  const [overExe, setOverExe] = useState<string | null>(null);

  const handleDragStart = (exe: string) => {
    setDragExe(exe);
    setOverExe(null);
  };
  const handleDragEnd = () => {
    setDragExe(null);
    setOverExe(null);
  };
  const handleDragOver = (e: DragEvent<HTMLDivElement>, exe: string) => {
    if (!dragExe || dragExe === exe) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (overExe !== exe) setOverExe(exe);
  };
  const handleDrop = (e: DragEvent<HTMLDivElement>, targetExe: string) => {
    e.preventDefault();
    if (dragExe && dragExe !== targetExe) {
      setCustomOrder(
        reorderCustomOrder(apps, customOrder, dragExe, targetExe),
      );
    }
    setDragExe(null);
    setOverExe(null);
  };

  return (
    <div className="flex h-full flex-col">
      <div className="shrink-0 px-6 pb-2 pt-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-[22px] font-bold tracking-tight text-foreground">
              {t("Mixer")}
            </h1>
            <p className="text-[12.5px] text-muted-foreground">
              {t("Control your audio environment")}
            </p>
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t("Refresh")}
              title={t("Refresh audio")}
              onClick={refresh}
            >
              <RefreshCw className="h-4 w-4 text-muted-foreground" />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t("Keep on top")}
              title={pinned ? t("Unpin on top") : t("Keep on top")}
              className={cn(pinned && "text-primary hover:text-primary")}
              onClick={() => setPinned(!pinned)}
            >
              <Pin className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t("Settings")}
              title={t("Settings")}
              onClick={() => setPage("settings")}
            >
              <Settings className="h-4 w-4 text-muted-foreground" />
            </Button>
          </div>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 mt-2">
          <OutputDeviceCard />
          <MasterSection />
        </div>

        <div className="mb-3 mt-4 flex flex-wrap items-center justify-between gap-3">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder={t("Search applications...")}
            className="w-64"
          />
          <div className="flex items-center gap-2">
            <MenuSelect
              value={sort}
              options={SORT_OPTIONS(t)}
              onSelect={(v) => setSort(v as SortMode)}
              label={t("Sort by")}
              className="w-44"
            />
            <Button
              variant="outline"
              size="icon-sm"
              className="h-8 w-8 shrink-0 border-border/80 bg-elevated/50 hover:bg-elevated"
              disabled={sort === "custom"}
              aria-label={
                sortDir === "asc"
                  ? t("Sort ascending")
                  : t("Sort descending")
              }
              title={
                sort === "custom"
                  ? t("Drag to reorder")
                  : sortDir === "asc"
                    ? t("Sort ascending")
                    : t("Sort descending")
              }
              onClick={() => setSortDir(sortDir === "asc" ? "desc" : "asc")}
            >
              {sortDir === "asc" ? (
                <ArrowUpNarrowWide className="h-4 w-4" />
              ) : (
                <ArrowDownNarrowWide className="h-4 w-4" />
              )}
            </Button>
            <div className="flex items-center rounded-lg border border-border/70 bg-card p-0.5">
              <Button
                variant={!gridView ? "secondary" : "ghost"}
                size="icon-xs"
                className="h-7 w-7 rounded-md"
                aria-label={t("List view")}
                onClick={() => patchSettings({ grid_view: false })}
              >
                <List className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant={gridView ? "secondary" : "ghost"}
                size="icon-xs"
                className="h-7 w-7 rounded-md"
                aria-label={t("Grid view")}
                onClick={() => patchSettings({ grid_view: true })}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </div>

        <div>
          {apps.length === 0 && <NoAppsEmpty />}
          {apps.length > 0 && visible.length === 0 && (
            <SearchEmpty query={search} />
          )}
          {gridView ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 pb-2">
              {visible.map((app) => (
                <AppCard
                  key={app.id}
                  app={app}
                  reorderable={reorderable}
                  dragging={dragExe === app.exe}
                  dragOver={overExe === app.exe}
                  onDragStart={() => handleDragStart(app.exe)}
                  onDragEnd={handleDragEnd}
                  onDragOver={(e) => handleDragOver(e, app.exe)}
                  onDrop={(e) => handleDrop(e, app.exe)}
                />
              ))}
            </div>
          ) : (
            <div className="space-y-1.5 pb-2">
              {visible.map((app) => (
                <AppRow
                  key={app.id}
                  app={app}
                  reorderable={reorderable}
                  dragging={dragExe === app.exe}
                  dragOver={overExe === app.exe}
                  onDragStart={() => handleDragStart(app.exe)}
                  onDragEnd={handleDragEnd}
                  onDragOver={(e) => handleDragOver(e, app.exe)}
                  onDrop={(e) => handleDrop(e, app.exe)}
                />
              ))}
            </div>
          )}
        </div>

        {apps.length > 0 && (
          <div className="mt-3 text-[11.5px] text-muted-foreground">
            {tf("Showing {visible} of {total} applications", {
              visible: visible.length,
              total: apps.length,
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function OutputDeviceCard() {
  const { t } = useI18n();
  const devices = useStore((s) => s.devices);
  const defaultDeviceId = useStore((s) => s.defaultDeviceId);
  const outputDeviceId = useStore((s) => s.outputDeviceId);
  const setOutputDevice = useStore((s) => s.setOutputDevice);
  const refresh = useStore((s) => s.refresh);
  const currentDeviceId = outputDeviceId ?? defaultDeviceId;

  const device =
    devices.find((d) => d.id === currentDeviceId) ??
    devices.find((d) => d.state === "active");

  if (!device) {
    return (
      <div className="flex h-[76px] items-center gap-3 rounded-xl border border-dashed border-border bg-card px-4">
        <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-medium">{t("No output devices found")}</div>
          <div className="text-[11.5px] text-muted-foreground">
            {t("Plug something in and refresh.")}
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={refresh}>
          <RefreshCw className="h-3.5 w-3.5" />
          {t("Refresh")}
        </Button>
      </div>
    );
  }

  return (
    <DevicePicker
      value={currentDeviceId}
      onSelect={(id) => {
        if (id) setOutputDevice(id);
      }}
      align="start"
      header={{
        title: t("Select Output Device"),
      }}
    >
      <div className="group flex h-[64px] items-center gap-3 rounded-xl border border-border/70 bg-card px-3.5 transition-colors hover:border-border hover:bg-elevated/40 cursor-pointer">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-elevated text-foreground">
          <DeviceIcon kind={device.kind} className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[10.5px] font-medium leading-none text-muted-foreground">
            {t("Output Device")}
          </div>
          <div className="mt-1 truncate text-[13.5px] font-semibold leading-tight text-foreground">
            {device.name}
          </div>
          <div className="mt-0.5 truncate text-[11px] leading-none text-muted-foreground">
            {device.description}
          </div>
        </div>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground/70 transition-transform group-hover:translate-y-0.5" />
      </div>
    </DevicePicker>
  );
}

function MasterSection() {
  const { t } = useI18n();
  const master = useStore((s) => s.master);
  const setMasterVolume = useStore((s) => s.setMasterVolume);
  const toggleMasterMute = useStore((s) => s.toggleMasterMute);
  const safety = useStore((s) => s.safety);
  const defaultDeviceId = useStore((s) => s.defaultDeviceId);
  const outputDeviceId = useStore((s) => s.outputDeviceId);
  const nightActive = useStore((s) => s.nightActive);
  const masterPeak = useStore((s) => s.levels["__master"] ?? 0);
  const masterDeviceId = outputDeviceId ?? defaultDeviceId;

  const limit = Math.min(
    masterDeviceId ? (safety.device_limits[masterDeviceId] ?? 100) : 100,
    100,
  );
  const cap = nightActive ? Math.min(limit, safety.night.max_volume) : limit;

  return (
    <div className="flex h-[64px] flex-col justify-between rounded-xl border border-border/70 bg-card px-3.5 py-2.5">
      <div className="text-[10.5px] font-medium leading-none text-muted-foreground">
        {t("Master Volume")}
      </div>
      <div className="flex items-center gap-2.5">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
          {master.mute ? (
            <VolumeX className="h-3.5 w-3.5" />
          ) : (
            <Volume2 className="h-3.5 w-3.5" />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <VolumeSlider
            value={[master.volume]}
            min={0}
            max={cap}
            step={1}
            muted={master.mute}
            peak={masterPeak}
            onValueChange={(v) => setMasterVolume(v[0])}
          />
        </div>
        <span
          className={cn(
            "w-8 shrink-0 text-right text-[12px] font-semibold tabular-nums",
            master.mute ? "text-muted-foreground" : "text-foreground",
          )}
        >
          {Math.round(master.volume)}%
        </span>
        <MuteButton muted={master.mute} onToggle={toggleMasterMute} size="sm" />
      </div>
    </div>
  );
}

function NoAppsEmpty() {
  const { t } = useI18n();
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-border bg-elevated text-muted-foreground">
        <AudioLines className="h-6 w-6" />
      </div>
      <h3 className="mt-4 text-[15px] font-semibold">
        {t("No apps playing audio")}
      </h3>
      <p className="mt-1 max-w-60 text-[12.5px] text-muted-foreground">
        {t("They will appear here when they make sound.")}
      </p>
    </div>
  );
}

function SearchEmpty({ query }: { query: string }) {
  const { t, tf } = useI18n();
  return (
    <div className="flex flex-col items-center justify-center py-14 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-border bg-elevated text-muted-foreground">
        <AudioLines className="h-5 w-5 opacity-40" />
      </div>
      <h3 className="mt-3 text-[14.5px] font-semibold">
        {tf("No apps match “{query}”", { query })}
      </h3>
      <p className="mt-1 text-[12.5px] text-muted-foreground">
        {t("Try a different name, like \"spotify\".")}
      </p>
    </div>
  );
}
