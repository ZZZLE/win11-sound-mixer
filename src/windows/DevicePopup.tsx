import { useEffect, useRef, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { Settings2 } from "lucide-react";
import { useI18n } from "@/lib/useI18n";
import { api, type DevicePopupPayload } from "@/lib/ipc";
import { useStore } from "@/lib/store";
import { DeviceRow } from "@/components/DevicePicker";
import { PopoverHeader } from "@/components/ui/popover";

/**
 * Dedicated always-on-top popup window for output device selection. Keeping
 * this list in its own window lets it overflow the mini panel without being
 * clipped by the mini window's bounds.
 */
export function DevicePopup() {
  const { t } = useI18n();
  const init = useStore((s) => s.init);
  const devices = useStore((s) => s.devices);
  const defaultDeviceId = useStore((s) => s.defaultDeviceId);
  const outputDeviceId = useStore((s) => s.outputDeviceId);
  const apps = useStore((s) => s.apps);
  const setOutputDevice = useStore((s) => s.setOutputDevice);
  const setAppDevice = useStore((s) => s.setAppDevice);

  const [payload, setPayload] = useState<DevicePopupPayload | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const lastHeightRef = useRef(0);

  useEffect(() => {
    document.body.classList.add("bg-popover");
    document.documentElement.style.background = "hsl(var(--popover))";
    return () => {
      document.body.classList.remove("bg-popover");
      document.documentElement.style.background = "";
    };
  }, []);

  useEffect(() => {
    void init();
  }, [init]);

  useEffect(() => {
    let disposed = false;
    let unlisten: (() => void) | undefined;

    void listen<DevicePopupPayload>("device-popup-open", (event) => {
      if (!disposed) setPayload(event.payload);
    }).then((un) => {
      if (disposed) un();
      else unlisten = un;
    });

    // If the window had not finished loading when opened, pick up the last
    // request from the backend when the listener is ready.
    void api.getDevicePopupState().then((state) => {
      if (!disposed && state) {
        setPayload((current) => current ?? state);
      }
    });

    // Safety net: if the open event raced with webview startup, reload the
    // current request as soon as the window receives focus.
    const syncState = () => {
      void api.getDevicePopupState().then((state) => {
        if (!disposed && state) setPayload(state);
      });
    };
    window.addEventListener("focus", syncState);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") void api.closeDevicePopup();
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      disposed = true;
      unlisten?.();
      window.removeEventListener("focus", syncState);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  useEffect(() => {
    if (!payload) return;
    const el = panelRef.current;
    if (!el) return;
    lastHeightRef.current = 0;
    let raf = 0;
    const report = () => {
      const height = Math.ceil(el.getBoundingClientRect().height);
      if (height <= 0) return;
      if (Math.abs(height - lastHeightRef.current) < 1) return;
      lastHeightRef.current = height;
      void api.resizeDevicePopup(height);
    };
    const schedule = () => {
      window.cancelAnimationFrame(raf);
      raf = window.requestAnimationFrame(report);
    };
    // Report synchronously once: the first open happens as the window becomes
    // visible, and we should not rely on animation frames being delivered
    // while the popup window was still hidden.
    report();
    const observer = new ResizeObserver(schedule);
    observer.observe(el);
    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(raf);
    };
  }, [payload]);

  if (!payload) return null;

  const isApp = payload.target === "app";
  const app = isApp ? apps.find((item) => item.id === payload.appId) : undefined;
  const value = isApp ? app?.routed_device ?? null : outputDeviceId;
  const effective = value ?? outputDeviceId ?? defaultDeviceId;
  const activeDevices = devices.filter((device) => device.state === "active");
  const subtitle = isApp
    ? `${app?.display_name ?? payload.appId ?? ""} · ${t("Routing")}`
    : undefined;

  const selectDevice = (id: string) => {
    if (isApp && payload.appId) {
      setAppDevice(payload.appId, id);
    } else {
      setOutputDevice(id);
    }
    void api.closeDevicePopup();
  };

  return (
    <div
      ref={panelRef}
      className="w-[288px] overflow-hidden border border-border bg-popover text-popover-foreground shadow-pop"
    >
      <PopoverHeader
        title={t("Select Output Device")}
        subtitle={subtitle}
        onClose={() => void api.closeDevicePopup()}
      />
      <div className="max-h-[300px] space-y-0.5 overflow-y-auto p-1.5 pt-1">
        {activeDevices.length === 0 && (
          <div className="px-3 py-6 text-center text-xs text-muted-foreground">
            {t("No active output devices found")}
          </div>
        )}
        {activeDevices.map((device) => (
          <DeviceRow
            key={device.id}
            device={device}
            selected={device.id === effective}
            onSelect={selectDevice}
          />
        ))}
      </div>
      <div className="mx-3 border-t border-border/70" />
      <button
        type="button"
        className="flex w-full items-center gap-2.5 px-3.5 py-3 text-[13px] text-muted-foreground transition-colors hover:bg-accent/60 hover:text-foreground"
        onClick={() => {
          void api.openDeviceSettings();
        }}
      >
        <Settings2 className="h-4 w-4" />
        {t("Device Settings")}
      </button>
    </div>
  );
}
