import { useI18n } from "@/lib/useI18n";
import { useEffect, useState, type ReactNode } from "react";
import {
  Moon,
  ShieldCheck,
  Brain,
  Database,
  Trash2,
  Info,
  EyeOff,
  RotateCcw,
} from "lucide-react";
import { useStore } from "@/lib/store";
import type { FocusApp, Settings as SettingsT } from "@/lib/types";
import { cn } from "@/lib/utils";
import { PageHeader, MenuSelect, type MenuOption } from "@/components/controls";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { VolumeSlider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import { MuteButton } from "@/components/MuteButton";
import { AppIcon } from "@/components/AppIcon";
import { api } from "@/lib/ipc";
import { setLanguage, tCategory, type Language } from "@/lib/i18n";

const LANGUAGES: MenuOption[] = [
  { value: "zh-CN", label: "简体中文" },
  { value: "en", label: "English" },
];

function THEMES(t: (s: string) => string): MenuOption[] { return [
  { value: "dark", label: t("Dark") },
  { value: "light", label: t("Light") },
  { value: "system", label: t("System") },
];
}

export function SettingsPage() {
  const { t, tf, lang } = useI18n();
  const settings = useStore((s) => s.settings);
  const patchSettings = useStore((s) => s.patchSettings);
  const focusApps = useStore((s) => s.focusApps);
  const updateFocusApps = useStore((s) => s.updateFocusApps);
  const apps = useStore((s) => s.apps);
  const ducking = useStore((s) => s.ducking);
  const updateDucking = useStore((s) => s.updateDucking);
  const duckingActive = useStore((s) => s.duckingActive);
  const safety = useStore((s) => s.safety);
  const updateSafety = useStore((s) => s.updateSafety);
  const focusActive = useStore((s) => s.focusActive);
  const devices = useStore((s) => s.devices);
  const excludedApps = useStore((s) => s.excludedApps);
  const restoreApp = useStore((s) => s.restoreApp);
  const restoreAllApps = useStore((s) => s.restoreAllApps);
  const refreshExcludedApps = useStore((s) => s.refreshExcludedApps);

  useEffect(() => {
    void refreshExcludedApps();
  }, [refreshExcludedApps]);

  const [memoryInfo, setMemoryInfo] = useState<string | null>(null);

  const appName = (exe: string) =>
    apps.find((a) => a.exe === exe)?.display_name ??
    exe.charAt(0).toUpperCase() + exe.slice(1);

  const duckingActiveApps = apps.filter((a) => a.active);

  const addFocusApp = (exe: string) => {
    if (focusApps.some((f) => f.exe === exe)) return;
    const source = apps.find((a) => a.exe === exe);
    const entry: FocusApp = {
      exe,
      volume: source?.volume ?? 20,
      mute: source?.mute ?? false,
    };
    updateFocusApps([...focusApps, entry]);
  };

  const setFocusValue = (exe: string, patch: Partial<FocusApp>) => {
    updateFocusApps(
      focusApps.map((f) => (f.exe === exe ? { ...f, ...patch } : f)),
    );
  };

  const toggleDuckTrigger = (exe: string) => {
    const has = ducking.trigger_apps.includes(exe);
    updateDucking({
      ...ducking,
      trigger_apps: has
        ? ducking.trigger_apps.filter((t) => t !== exe)
        : [...ducking.trigger_apps, exe],
    });
  };

  const clearMemory = async () => {
    await api.clearMemory();
    setMemoryInfo(t("All remembered per-device settings cleared."));
    setTimeout(() => setMemoryInfo(null), 2600);
  };

  const focusOptions: MenuOption[] = apps
    .filter((a) => !focusApps.some((f) => f.exe === a.exe))
    .map((a) => ({ value: a.exe, label: a.display_name }));

  return (
    <div className="flex h-full flex-col">
      <div className="shrink-0 px-6 pb-3 pt-[18px]">
        <PageHeader
          title={t("Settings")}
          subtitle={t("Tune Mixero to your ears.")}
        />
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 pb-6">
        {/* General */}
        <Card
          title={t("General")}
          desc={t("Appearance, startup and global behavior.")}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[13px] font-medium">{t("Theme")}</div>
              <div className="text-[11.5px] text-muted-foreground">
                {t("Follow Windows or pick one.")}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11.5px] text-muted-foreground">{t("Language")}</span>
              <MenuSelect
                value={lang}
                options={LANGUAGES}
                align="end"
                className="w-32"
                onSelect={(v) => setLanguage(v as Language)}
              />
              <MenuSelect
                value={settings.theme}
                options={THEMES(t)}
                align="end"
                className="w-32"
                onSelect={(v) =>
                  patchSettings({ theme: v as SettingsT["theme"] })
                }
              />
            </div>
          </div>
          <div className="mt-3 space-y-3 border-t border-border/50 pt-3">
            <ToggleRow
              title={t("Launch at startup")}
              desc={t("Start Mixero quietly with Windows.")}
              checked={settings.launch_on_startup}
              onChange={(v) => patchSettings({ launch_on_startup: v })}
            />
            <ToggleRow
              title={t("Per-device memory")}
              desc={t("Remember each app's volume for every output device.")}
              checked={settings.per_device_memory}
              onChange={(v) => patchSettings({ per_device_memory: v })}
            />
          </div>
        </Card>
        {/* Excluded apps */}
        <Card
          title={t("Excluded apps")}
          desc={t("Right-click an app in the Mixer to hide it. Excluded apps are hidden from the Mixer and Mini panel.")}
          right={
            <div className="flex shrink-0 items-center gap-2">
              {excludedApps.length > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 gap-1.5 text-[11.5px] text-muted-foreground hover:text-destructive"
                  onClick={() => void restoreAllApps()}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {t("Restore all")}
                </Button>
              )}
              <EyeOff className="h-4 w-4 text-muted-foreground" />
            </div>
          }
        >
          {excludedApps.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border/70 px-3 py-4 text-center text-[12px] text-muted-foreground">
              {t("No excluded apps yet.")}
            </div>
          ) : (
            <div className="space-y-1.5">
              {excludedApps.map((item) => (
                <div
                  key={item.exe}
                  className="flex items-center gap-2.5 rounded-lg border border-border/60 bg-elevated/30 px-2.5 py-1.5"
                >
                  <AppIcon
                    appId={item.exe}
                    name={item.display_name}
                    className="h-7 w-7 shrink-0 rounded-md"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[12.5px] font-medium leading-tight">
                      {item.display_name}
                    </div>
                    <div className="truncate text-[11px] leading-tight text-muted-foreground">
                      {item.exe}
                      {item.category ? ` · ${tCategory(item.category)}` : ""}
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 shrink-0 gap-1.5 text-[11.5px]"
                    onClick={() => void restoreApp(item.exe)}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {t("Restore")}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>
{/* Focus Audio */}
        <Card
          title={t("Focus Audio")}
          desc={t("One click that mutes the background and leaves just what you need.")}
          right={
            <span
              className={cn(
                "rounded-md px-2 py-1 text-[11px] font-medium",
                focusActive
                  ? "bg-primary/15 text-primary"
                  : "bg-secondary/60 text-muted-foreground",
              )}
            >
              {focusActive ? t("Active now") : t("Ready")}
            </span>
          }
        >
          <div className="space-y-1.5">
            {focusApps.map((f) => (
              <div
                key={f.exe}
                className="flex items-center gap-2.5 rounded-lg border border-border/60 bg-elevated/30 px-2.5 py-1.5"
              >
                <span className="w-28 truncate text-[12.5px] font-medium">
                  {appName(f.exe)}
                </span>
                <div className="min-w-0 flex-1">
                  <VolumeSlider
                    value={[f.volume ?? 20]}
                    min={0}
                    max={100}
                    step={1}
                    muted={f.mute ?? false}
                    onValueChange={(v) =>
                      setFocusValue(f.exe, { volume: v[0], mute: false })
                    }
                  />
                </div>
                <span className="w-9 text-right text-[11.5px] tabular-nums text-muted-foreground">
                  {f.volume != null ? `${Math.round(f.volume)}%` : "—"}
                </span>
                <MuteButton
                  muted={f.mute ?? false}
                  onToggle={() =>
                    setFocusValue(f.exe, { mute: !(f.mute ?? false) })
                  }
                  size="sm"
                />
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label={t("Remove")}
                  className="text-muted-foreground hover:text-destructive"
                  onClick={() =>
                    updateFocusApps(focusApps.filter((x) => x.exe !== f.exe))
                  }
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
            {focusApps.length === 0 && (
              <div className="rounded-lg border border-dashed border-border/70 px-3 py-4 text-center text-[12px] text-muted-foreground">
                {t("Add apps to shape your Focus scene.")}
              </div>
            )}
          </div>
          <div className="mt-2.5 flex items-center gap-2">
            <MenuSelect
              value=""
              align="start"
              className="h-8 w-52"
              placeholder={t("Add an app to focus…")}
              options={focusOptions}
              onSelect={addFocusApp}
            />
            <span className="text-[11px] text-muted-foreground">
              {t("Apps not listed are muted during Focus.")}
            </span>
          </div>
        </Card>
{/* Smart Ducking */}
        <Card
          title={t("Smart ducking")}
          desc={t("Automatically lower background music while you talk.")}
          right={
            <span
              className={cn(
                "rounded-md px-2 py-1 text-[11px] font-medium",
                duckingActive
                  ? "bg-amber-500/15 text-amber-400"
                  : "bg-secondary/60 text-muted-foreground",
              )}
            >
              {duckingActive ? t("Ducking now") : ducking.enabled ? t("Enabled") : t("Off")}
            </span>
          }
        >
          <div className="space-y-4">
            <ToggleRow
              title={t("Enable smart ducking")}
              desc={tf(
                "Background apps drop to {pct}% when a trigger app makes sound.",
                { pct: Math.round(ducking.duck_volume) },
              )}
              checked={ducking.enabled}
              onChange={(v) => updateDucking({ ...ducking, enabled: v })}
            />
            {ducking.enabled && (
              <>
                <SliderSetting
                  icon={<Brain className="h-3.5 w-3.5" />}
                  label={t("Background volume when ducking")}
                  value={Math.round(ducking.duck_volume)}
                  min={0}
                  max={100}
                  onValueChange={(v) =>
                    updateDucking({ ...ducking, duck_volume: v })
                  }
                />
                <SliderSetting
                  icon={<Moon className="h-3.5 w-3.5" />}
                  label={t("Fade duration")}
                  value={ducking.fade_ms}
                  min={200}
                  max={3000}
                  step={100}
                  unit={t("ms")}
                  onValueChange={(v) =>
                    updateDucking({ ...ducking, fade_ms: v })
                  }
                />
                <div>
                  <div className="mb-1.5 text-[12px] font-medium text-muted-foreground">
                    {t("Trigger apps — sound from these dips the background")}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {duckingActiveApps.map((a) => {
                      const on = ducking.trigger_apps.includes(a.exe);
                      return (
                        <button
                          key={a.exe}
                          onClick={() => toggleDuckTrigger(a.exe)}
                          className={cn(
                            "rounded-md border px-2 py-1 text-[11.5px] transition-colors",
                            on
                              ? "border-primary/40 bg-primary/10 text-foreground"
                              : "border-border/70 bg-elevated/40 text-muted-foreground hover:text-foreground",
                          )}
                        >
                          {a.display_name}
                        </button>
                      );
                    })}
                    {apps.length === 0 && (
                      <span className="text-[11.5px] text-muted-foreground">
                        {t("No apps running to pick from.")}
                      </span>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </Card>
{/* Safety */}
        <Card
          title={t("Safety volume")}
          desc={t("Protect your ears with per-device limits and night quiet hours.")}
          right={<ShieldCheck className="h-4 w-4 text-muted-foreground" />}
        >
          <div className="space-y-3.5">
            {devices.map((d) => {
              const limit = Math.min(safety.device_limits[d.id] ?? 100, 100);
              return (
                <SliderSetting
                  key={d.id}
                  label={d.name}
                  value={Math.round(limit)}
                  min={0}
                  max={100}
                  hint={
                    limit >= 100
                      ? t("No limit")
                      : tf("{pct}% max", { pct: Math.round(limit) })
                  }
                  onValueChange={(v) => {
                    const limits = { ...safety.device_limits };
                    if (v >= 100) delete limits[d.id];
                    else limits[d.id] = v;
                    updateSafety({ ...safety, device_limits: limits });
                  }}
                />
              );
            })}
            {devices.length === 0 && (
              <div className="text-[12px] text-muted-foreground">
                {t("No output devices found.")}
              </div>
            )}

            <div className="rounded-xl border border-border/60 bg-elevated/30 p-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-1.5 text-[13px] font-medium">
                    <Moon className="h-3.5 w-3.5 text-muted-foreground" />
                    {t("Night quiet hours")}
                  </div>
                  <div className="text-[11.5px] text-muted-foreground">
                    {tf("Between {start} and {end}, master volume caps at {max}%.", {
                      start: safety.night.start,
                      end: safety.night.end,
                      max: Math.round(safety.night.max_volume),
                    })}
                  </div>
                </div>
                <Switch
                  checked={safety.night.enabled}
                  onCheckedChange={(v) =>
                    updateSafety({
                      ...safety,
                      night: { ...safety.night, enabled: v },
                    })
                  }
                />
              </div>
              {safety.night.enabled && (
                <div className="mt-3 flex flex-wrap items-end gap-3">
                  <div>
                    <label className="mb-1 block text-[11px] text-muted-foreground">
                      {t("Start")}
                    </label>
                    <Input
                      value={safety.night.start}
                      type="time"
                      className="h-8 w-28 text-[12px]"
                      onChange={(e) =>
                        updateSafety({
                          ...safety,
                          night: { ...safety.night, start: e.target.value },
                        })
                      }
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-muted-foreground">
                      {t("End")}
                    </label>
                    <Input
                      value={safety.night.end}
                      type="time"
                      className="h-8 w-28 text-[12px]"
                      onChange={(e) =>
                        updateSafety({
                          ...safety,
                          night: { ...safety.night, end: e.target.value },
                        })
                      }
                    />
                  </div>
                  <div className="min-w-0 flex-1 basis-40">
                    <div className="mb-1 flex justify-between text-[11px] text-muted-foreground">
                      <span>{t("Maximum at night")}</span>
                      <span className="tabular-nums">
                        {Math.round(safety.night.max_volume)}%
                      </span>
                    </div>
                    <VolumeSlider
                      value={[safety.night.max_volume]}
                      min={0}
                      max={100}
                      step={1}
                      onValueChange={(v) =>
                        updateSafety({
                          ...safety,
                          night: { ...safety.night, max_volume: v[0] },
                        })
                      }
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </Card>
{/* Per-device memory */}
        <Card
          title={t("Per-device memory")}
          desc={t("Volumes are recalled automatically when you switch outputs.")}
          right={<Database className="h-4 w-4 text-muted-foreground" />}
        >
          <div className="flex items-center justify-between gap-3">
            <p className="text-[12px] leading-relaxed text-muted-foreground">
              {t("Example: Spotify at 45% on Speakers, 72% on Headphones. Switch the output and Spotify follows automatically.")}
            </p>
            <Button
              variant="outline"
              size="sm"
              className="h-8 shrink-0 gap-1.5 text-[12px] hover:border-destructive/30 hover:text-destructive"
              onClick={() => void clearMemory()}
            >
              <Trash2 className="h-3.5 w-3.5" />
              {t("Forget everything")}
            </Button>
          </div>
          {memoryInfo && (
            <div className="mt-2 text-[11.5px] text-primary">{memoryInfo}</div>
          )}
        </Card>

        {/* About */}
        <Card title={t("About")} desc={t("Mixero — a tiny, powerful audio mixer.")}>
          <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
            <Info className="h-3.5 w-3.5" />
            {t("Version 1.0.0 · Opens the Quick Mixer with")}{" "}
            <span className="kbd">{t("Ctrl Alt M")}</span> {t("· Closes to the tray.")}
          </div>
        </Card>
      </div>
    </div>
  );
}
function Card({
  title,
  desc,
  right,
  children,
}: {
  title: string;
  desc?: string;
  right?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-border/70 bg-card/60 p-4">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[13.5px] font-semibold tracking-tight">{title}</div>
          {desc && (
            <div className="mt-0.5 text-[11.5px] text-muted-foreground">{desc}</div>
          )}
        </div>
        {right}
      </div>
      {children}
    </div>
  );
}

function ToggleRow({
  title,
  desc,
  checked,
  onChange,
}: {
  title: string;
  desc?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <div className="text-[13px] font-medium">{title}</div>
        {desc && (
          <div className="text-[11.5px] text-muted-foreground">{desc}</div>
        )}
      </div>
      <Switch checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

function SliderSetting({
  label,
  hint,
  value,
  min,
  max,
  step,
  unit,
  icon,
  onValueChange,
}: {
  label: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  icon?: ReactNode;
  onValueChange: (v: number) => void;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-[11.5px]">
        <span className="flex items-center gap-1.5 text-muted-foreground">
          {icon}
          {label}
        </span>
        <span className="tabular-nums text-foreground/80">
          {value}
          {unit ?? "%"}
          {hint ? ` · ${hint}` : ""}
        </span>
      </div>
      <VolumeSlider
        value={[value]}
        min={min}
        max={max}
        step={step ?? 1}
        onValueChange={(v) => onValueChange(v[0])}
      />
    </div>
  );
}
