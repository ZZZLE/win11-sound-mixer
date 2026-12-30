import { useI18n } from "@/lib/useI18n";
import { useState, useEffect } from "react";
import {
  SlidersHorizontal,
  VolumeX,
  Volume2,
  Speaker,
  Settings,
  Power,
  ChevronRight,
  Check,
} from "lucide-react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { api } from "@/lib/ipc";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { DeviceIcon } from "@/components/DevicePicker";

export function TrayMenu() {
  const { t } = useI18n();
  const init = useStore((s) => s.init);
  const master = useStore((s) => s.master);
  const toggleMasterMute = useStore((s) => s.toggleMasterMute);
  const devices = useStore((s) => s.devices);
  const defaultDeviceId = useStore((s) => s.defaultDeviceId);
  const outputDeviceId = useStore((s) => s.outputDeviceId);
  const setOutputDevice = useStore((s) => s.setOutputDevice);
  const setPage = useStore((s) => s.setPage);

  const [deviceMenuOpen, setDeviceMenuOpen] = useState(false);

  useEffect(() => {
    void init();
  }, [init]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") void getCurrentWindow().hide();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const currentOutputId = outputDeviceId ?? defaultDeviceId;
  const outputDevice = devices.find((d) => d.id === currentOutputId);
  const activeDevices = devices.filter((d) => d.state === "active");

  const openMixer = (page?: "mixer" | "settings") => {
    if (page) setPage(page);
    void api.openMainMixer();
    void getCurrentWindow().hide();
  };

  return (
    <div className="flex h-full flex-col justify-start bg-card/95 p-1.5 text-foreground select-none ring-1 ring-inset ring-black/[0.08] dark:ring-white/[0.08]">
      <div className="space-y-0.5 text-[12.5px] font-medium">
        <button
          onClick={() => openMixer("mixer")}
          className="flex h-7 w-full items-center gap-2 rounded-md px-2 transition-colors hover:bg-accent hover:text-foreground text-foreground/90"
        >
          <SlidersHorizontal className="h-3.5 w-3.5 text-muted-foreground" />
          <span>{t("Open Mixer")}</span>
        </button>

        <button
          onClick={toggleMasterMute}
          className="flex h-7 w-full items-center justify-between rounded-md px-2 transition-colors hover:bg-accent hover:text-foreground text-foreground/90"
        >
          <div className="flex items-center gap-2">
            {master.mute ? (
              <VolumeX className="h-3.5 w-3.5 text-destructive" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 text-muted-foreground" />
            )}
            <span>{t("Master Mute")}</span>
          </div>
          {master.mute && (
            <span className="text-[10.5px] text-destructive font-normal">{t("Muted")}</span>
          )}
        </button>

        <div>
          <button
            onClick={() => setDeviceMenuOpen(!deviceMenuOpen)}
            className="flex h-7 w-full items-center justify-between rounded-md px-2 transition-colors hover:bg-accent hover:text-foreground text-foreground/90"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Speaker className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              <span>{t("Output Device")}</span>
            </div>
            <div className="flex items-center gap-1 min-w-0">
              <span className="truncate max-w-24 text-[11.5px] text-muted-foreground">
                {outputDevice?.name ?? t("Speakers")}
              </span>
              <ChevronRight
                className={cn(
                  "h-3 w-3 shrink-0 text-muted-foreground/70 transition-transform",
                  deviceMenuOpen && "rotate-90",
                )}
              />
            </div>
          </button>

          {deviceMenuOpen && (
            <div className="my-1 ml-3 space-y-0.5 border-l border-border/80 pl-1.5">
              {activeDevices.map((d) => (
                <button
                  key={d.id}
                  onClick={() => {
                    setOutputDevice(d.id);
                    setDeviceMenuOpen(false);
                  }}
                  className={cn(
                    "flex h-6 w-full items-center justify-between rounded px-1.5 text-[11.5px] transition-colors",
                    d.id === currentOutputId
                      ? "bg-primary/15 text-primary font-semibold"
                      : "text-muted-foreground hover:bg-accent hover:text-foreground",
                  )}
                >
                  <div className="flex items-center gap-1.5 truncate">
                    <DeviceIcon kind={d.kind} className="h-3 w-3" />
                    <span className="truncate">{d.name}</span>
                  </div>
                  {d.id === currentOutputId && (
                    <Check className="h-3 w-3 shrink-0 text-primary" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="my-1 border-t border-border/70" />

        <button
          onClick={() => openMixer("settings")}
          className="flex h-7 w-full items-center gap-2 rounded-md px-2 transition-colors hover:bg-accent hover:text-foreground text-foreground/90"
        >
          <Settings className="h-3.5 w-3.5 text-muted-foreground" />
          <span>{t("Settings")}</span>
        </button>

        <button
          onClick={() => void api.quit()}
          className="flex h-7 w-full items-center gap-2 rounded-md px-2 transition-colors hover:bg-destructive/15 hover:text-destructive text-foreground/90"
        >
          <Power className="h-3.5 w-3.5 text-muted-foreground hover:text-destructive" />
          <span>{t("Quit")}</span>
        </button>
      </div>
    </div>
  );
}
