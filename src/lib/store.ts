import { create } from "zustand";
import { api, getState, subscribeEvents } from "./ipc";
import { clamp } from "./utils";
import type {
  AppInfo,
  AppState,
  DeviceInfo,
  DuckingConfig,
  ExcludedAppInfo,
  MasterState,
  Profile,
  QuickSwitchDevices,
  Rule,
  SafetyConfig,
  Settings,
  ShortcutBinding,
  SortDir,
  SortMode,
} from "./types";

export type Page =
  | "mixer"
  | "devices"
  | "profiles"
  | "rules"
  | "settings"
  | "shortcuts";

interface MixeroStore {
  loaded: boolean;
  devices: DeviceInfo[];
  defaultDeviceId: string | null;
  outputDeviceId: string | null;
  apps: AppInfo[];
  master: MasterState;
  settings: Settings;
  profiles: Profile[];
  rules: Rule[];
  ducking: DuckingConfig;
  focusApps: AppState["focus_apps"];
  safety: SafetyConfig;
  nightActive: boolean;
  focusActive: boolean;
  duckingActive: boolean;
  shortcuts: ShortcutBinding[];
  quickSwitch: QuickSwitchDevices;
  excludedApps: ExcludedAppInfo[];
  levels: Record<string, number>;
  icons: Record<string, string>;
  page: Page;
  search: string;
  lastAppliedProfile: string | null;
  pinned: boolean;

  init: () => Promise<void>;
  setPage: (p: Page) => void;
  setSearch: (s: string) => void;
  setPinned: (p: boolean) => void;

  setMasterVolume: (v: number) => void;
  toggleMasterMute: () => void;
  setAppVolume: (id: string, v: number) => void;
  toggleAppMute: (id: string) => void;
  setAppDevice: (id: string, deviceId: string | null) => void;
  setDefaultDevice: (id: string) => void;
  setOutputDevice: (id: string) => void;
  refresh: () => void;

  patchSettings: (patch: Partial<Settings>) => void;
  setSort: (mode: SortMode) => void;
  setSortDir: (dir: SortDir) => void;
  setCustomOrder: (order: string[]) => void;

  applyProfile: (id: string) => void;
  captureCurrentProfile: (name: string, emoji: string) => Promise<void>;
  updateProfiles: (profiles: Profile[]) => Promise<void>;
  updateRules: (rules: Rule[]) => Promise<void>;
  toggleFocus: () => void;
  updateDucking: (cfg: DuckingConfig) => Promise<void>;
  updateSafety: (cfg: SafetyConfig) => Promise<void>;
  updateShortcuts: (shortcuts: ShortcutBinding[]) => Promise<void>;
  saveQuickSwitch: (config: QuickSwitchDevices) => Promise<void>;
  excludeApp: (app: AppInfo) => Promise<void>;
  restoreApp: (exe: string) => Promise<void>;
  restoreAllApps: () => Promise<void>;
  refreshExcludedApps: () => Promise<void>;
  updateFocusApps: (apps: AppState["focus_apps"]) => Promise<void>;
}

let subscribed = false;

let lastCallTime: Record<string, number> = {};
let lastSentTime: Record<string, number> = {};
let lastRouteTime: Record<string, number> = {};
let pendingCalls: Record<string, { vol: number; timer: ReturnType<typeof setTimeout> }> = {};

export const useStore = create<MixeroStore>((set, get) => ({
  loaded: false,
  devices: [],
  defaultDeviceId: null,
  outputDeviceId: null,
  apps: [],
  master: { volume: 0, mute: false, device_id: null },
  settings: {
    theme: "dark",
    sort: "currently-playing",
    sort_dir: "desc",
    custom_order: [],
    per_device_memory: true,
    launch_on_startup: false,
    grid_view: false,
  },
  profiles: [],
  rules: [],
  ducking: {
    enabled: false,
    duck_volume: 20,
    fade_ms: 800,
    trigger_apps: [],
  },
  focusApps: [],
  safety: {
    device_limits: {},
    night: { enabled: false, start: "00:00", end: "08:00", max_volume: 40 },
  },
  nightActive: false,
  focusActive: false,
  duckingActive: false,
  shortcuts: [],
  quickSwitch: { device_a: null, device_b: null },
  excludedApps: [],
  levels: {},
  icons: {},
  page: "mixer",
  search: "",
  lastAppliedProfile: null,
  pinned: false,

  init: async () => {
    let state: Awaited<ReturnType<typeof getState>> | null = null;
    let lastErr: unknown = null;
    for (let attempt = 0; attempt < 3 && !state; attempt += 1) {
      try {
        state = await getState();
      } catch (err) {
        lastErr = err;
        if (attempt < 2) {
          await new Promise((resolve) => setTimeout(resolve, 160));
        }
      }
    }
    if (state) {
      set({
        loaded: true,
        devices: state.devices,
        defaultDeviceId: state.default_device_id,
        outputDeviceId: state.output_device_id ?? state.default_device_id,
        apps: state.apps,
        master: state.master,
        settings: state.settings,
        profiles: state.profiles,
        rules: state.rules,
        ducking: state.ducking,
        focusApps: state.focus_apps,
        safety: state.safety,
        nightActive: state.night_active,
        focusActive: state.focus_active,
        duckingActive: state.ducking_active,
        shortcuts: state.shortcuts,
        quickSwitch: state.quick_switch ?? { device_a: null, device_b: null },
        excludedApps: state.excluded_apps ?? [],
      });
      applyTheme(state.settings.theme);
    } else {
      console.error("Failed to load initial state from backend:", lastErr);
      // Ensure UI still unlocks even if get_state throws
      set({ loaded: true });
    }
    if (subscribed) return;
    subscribed = true;
    subscribeEvents({
      onApps: (incomingApps) => {
        set((s) => {
          const excluded = new Set(
            s.excludedApps.map((e) => e.exe.toLowerCase()),
          );
          // If the user recently changed volume or device locally, keep the local state until the debounce settles
          const merged = incomingApps
            .filter((inc) => !excluded.has(inc.exe.toLowerCase()))
            .map((inc) => {
            const current = s.apps.find((a) => a.id === inc.id);
            if (!current) return inc;

            const lastTouch = lastCallTime[inc.id] ?? 0;
            const volume = Date.now() - lastTouch < 500 ? current.volume : inc.volume;
            // Keep an optimistic route choice briefly; later changes from the
            // floating device picker (another webview) must win.
            const routeTouch = lastRouteTime[inc.id] ?? 0;
            const routed_device =
              Date.now() - routeTouch < 500
                ? current.routed_device
                : inc.routed_device;

            return {
              ...inc,
              volume,
              routed_device,
            };
            });
          return { apps: merged };
        });
      },
      onDevices: (devices, defaultId, outputId) =>
        set({
          devices,
          defaultDeviceId: defaultId,
          outputDeviceId: outputId ?? defaultId,
        }),
      onMaster: (incomingMaster) => {
        set((s) => {
          const lastTouch = lastCallTime["master"] ?? 0;
          if (
            Date.now() - lastTouch < 500 &&
            incomingMaster.device_id === s.master.device_id
          ) {
            return { master: { ...incomingMaster, volume: s.master.volume } };
          }
          return { master: incomingMaster };
        });
      },
      onSettings: (settings) => {
        set({ settings });
        applyTheme(settings.theme);
      },
      onFocus: (active) => set({ focusActive: active }),
      onDucking: (active) => set({ duckingActive: active }),
      onNight: (active) => set({ nightActive: active }),
      onProfileApplied: (id) => set({ lastAppliedProfile: id }),
      onLevels: (levels) => set({ levels }),
      onQuickSwitch: (quickSwitch) => set({ quickSwitch }),
      onExcludedApps: (excludedApps) => set((s) => ({
        excludedApps,
        apps: s.apps.filter(
          (a) =>
            !excludedApps.some(
              (e) => e.exe.toLowerCase() === a.exe.toLowerCase(),
            ),
        ),
      })),
    });
    const { listen } = await import("@tauri-apps/api/event");
    listen<{ id: string; icon: string }>("app-icon", (e) => {
      set((s) => ({ icons: { ...s.icons, [e.payload.id]: e.payload.icon } }));
    }).catch(() => {});
  },

  setPage: (p) => set({ page: p }),
  setSearch: (s) => set({ search: s }),
  setPinned: (p) => {
    set({ pinned: p });
    api.setMainPinned(p);
  },

  setMasterVolume: (v) => {
    const vol = clamp(Math.round(v), 0, 100);
    lastCallTime["master"] = Date.now();
    set((s) => ({ master: { ...s.master, volume: vol } }));
    const now = Date.now();
    const last = lastSentTime["master"] ?? 0;
    if (now - last > 30) {
      lastSentTime["master"] = now;
      if (pendingCalls["master"]) {
        clearTimeout(pendingCalls["master"].timer);
        delete pendingCalls["master"];
      }
      api.setMasterVolume(vol);
    } else {
      if (pendingCalls["master"]) {
        clearTimeout(pendingCalls["master"].timer);
      }
      pendingCalls["master"] = {
        vol,
        timer: setTimeout(() => {
          lastSentTime["master"] = Date.now();
          api.setMasterVolume(vol);
          delete pendingCalls["master"];
        }, 30),
      };
    }
  },
  toggleMasterMute: () => {
    const mute = !get().master.mute;
    set((s) => ({ master: { ...s.master, mute } }));
    api.setMasterMute(mute);
  },
  setAppVolume: (id, v) => {
    const vol = clamp(Math.round(v), 0, 100);
    lastCallTime[id] = Date.now();
    set((s) => ({
      apps: s.apps.map((a) => (a.id === id ? { ...a, volume: vol } : a)),
    }));
    api.setAppVolume(id, vol);
  },
  toggleAppMute: (id) => {
    const app = get().apps.find((a) => a.id === id);
    if (!app) return;
    const mute = !app.mute;
    set((s) => ({
      apps: s.apps.map((a) => (a.id === id ? { ...a, mute } : a)),
    }));
    api.setAppMute(id, mute);
  },
  setAppDevice: (id, deviceId) => {
    lastRouteTime[id] = Date.now();
    set((s) => ({
      apps: s.apps.map((a) =>
        a.id === id ? { ...a, routed_device: deviceId } : a,
      ),
    }));
    api.setAppDevice(id, deviceId);
  },
  setDefaultDevice: (id) => {
    set((s) => ({
      devices: s.devices.map((d) => ({ ...d, is_default: d.id === id })),
      defaultDeviceId: id,
    }));
    api.setDefaultDevice(id);
  },
  setOutputDevice: (id) => {
    // Switching the current device clears per-app routes on the backend.
    // Drop any optimistic route guard so the apps event is reflected at once.
    lastRouteTime = {};
    set({ outputDeviceId: id });
    api.setOutputDevice(id);
  },
  refresh: () => api.refresh(),

  patchSettings: (patch) => {
    const settings = { ...get().settings, ...patch };
    set({ settings });
    applyTheme(settings.theme);
    api.saveSettings(settings);
  },
  setSort: (mode) =>
    get().patchSettings({ sort: mode, sort_dir: defaultSortDir(mode) }),
  setSortDir: (dir) => get().patchSettings({ sort_dir: dir }),
  setCustomOrder: (order) => get().patchSettings({ custom_order: order }),

    applyProfile: (id) => {
    const profile = get().profiles.find((p) => p.id === id);
    if (profile) {
      const now = Date.now();
      profile.apps.forEach((app) => {
        lastCallTime[app.exe] = now;
      });
      if (profile.master_volume !== undefined) {
        lastCallTime["master"] = now;
      }
      set((s) => ({
        lastAppliedProfile: id,
        apps: s.apps.map((a) => {
          const pApp = profile.apps.find((pa) => pa.exe === a.exe);
          return pApp ? { ...a, volume: pApp.volume, mute: pApp.mute } : a;
        }),
        master:
          profile.master_volume !== undefined && profile.master_volume !== null
            ? { ...s.master, volume: profile.master_volume }
            : s.master,
      }));
    } else {
      set({ lastAppliedProfile: id });
    }
    api.applyProfile(id);
  },
  captureCurrentProfile: async (name, emoji) => {
    const outputDevice = get().outputDeviceId ?? get().defaultDeviceId;
    const profile = await api.captureProfile(name, emoji, outputDevice);
    set((s) => ({ profiles: [profile, ...s.profiles] }));
  },
  updateProfiles: async (profiles) => {
    set({ profiles });
    await api.saveProfiles(profiles);
  },
  updateRules: async (rules) => {
    set({ rules });
    await api.saveRules(rules);
  },
  toggleFocus: () => {
    const active = !get().focusActive;
    set({ focusActive: active });
    api.setFocus(active);
  },
  updateDucking: async (ducking) => {
    set({ ducking });
    await api.saveDucking(ducking);
  },
  updateSafety: async (safety) => {
    set({ safety });
    await api.saveSafety(safety);
  },
  updateShortcuts: async (shortcuts) => {
    set({ shortcuts });
    await api.saveShortcuts(shortcuts);
  },
  saveQuickSwitch: async (quickSwitch) => {
    set({ quickSwitch });
    try {
      const saved = await api.saveQuickSwitch(quickSwitch);
      set({ quickSwitch: saved });
    } catch (err) {
      console.error("Failed to save quick switch devices:", err);
    }
  },
  excludeApp: async (app) => {
    const current = get().excludedApps;
    if (current.some((e) => e.exe.toLowerCase() === app.exe.toLowerCase())) {
      return;
    }
    const next: ExcludedAppInfo[] = [
      ...current,
      {
        exe: app.exe.toLowerCase(),
        display_name: app.display_name,
        category: app.category,
      },
    ];
    set((s) => ({
      excludedApps: next,
      apps: s.apps.filter(
        (a) => a.exe.toLowerCase() !== app.exe.toLowerCase(),
      ),
    }));
    try {
      const saved = await api.saveExcludedApps(next.map((e) => e.exe));
      set({ excludedApps: saved });
    } catch (err) {
      console.error("Failed to exclude app:", err);
    }
  },
  restoreApp: async (exe) => {
    const target = exe.toLowerCase();
    const next = get().excludedApps.filter(
      (e) => e.exe.toLowerCase() !== target,
    );
    set({ excludedApps: next });
    try {
      const saved = await api.saveExcludedApps(next.map((e) => e.exe));
      set({ excludedApps: saved });
    } catch (err) {
      console.error("Failed to restore app:", err);
    }
  },
  restoreAllApps: async () => {
    set({ excludedApps: [] });
    try {
      const saved = await api.saveExcludedApps([]);
      set({ excludedApps: saved });
    } catch (err) {
      console.error("Failed to restore excluded apps:", err);
    }
  },
  refreshExcludedApps: async () => {
    try {
      const excludedApps = await api.getExcludedApps();
      set((s) => ({
        excludedApps,
        apps: s.apps.filter(
          (a) =>
            !excludedApps.some(
              (e) => e.exe.toLowerCase() === a.exe.toLowerCase(),
            ),
        ),
      }));
    } catch (err) {
      console.error("Failed to load excluded apps:", err);
    }
  },
  updateFocusApps: async (focusApps) => {
    set({ focusApps });
    await api.saveFocusApps(focusApps);
  },
}));

export function applyTheme(theme: Settings["theme"]) {
  const root = document.documentElement;
  if (theme === "light") {
    root.classList.remove("dark");
    root.classList.add("light");
  } else {
    root.classList.add("dark");
    root.classList.remove("light");
  }
}

export function visibleApps(
  apps: AppInfo[],
  search: string,
  sort: SortMode,
  dir: SortDir = defaultSortDir(sort),
  customOrder: string[] = [],
  playingIds?: string[],
): AppInfo[] {
  const q = search.trim().toLowerCase();
  const filtered = q
    ? apps.filter(
        (a) =>
          a.display_name.toLowerCase().includes(q) ||
          a.category.toLowerCase().includes(q) ||
          a.exe.toLowerCase().includes(q),
      )
    : apps;
  const sorted = [...filtered];
  const byName = (a: AppInfo, b: AppInfo) =>
    a.display_name
      .toLowerCase()
      .localeCompare(b.display_name.toLowerCase());
  const applyDir = (n: number) => (dir === "asc" ? n : -n);
  const isPlaying = (a: AppInfo) =>
    playingIds
      ? playingIds.includes(a.id)
      : a.active || a.peak > 0.004;

  switch (sort) {
    case "name":
      sorted.sort((a, b) => applyDir(byName(a, b)));
      break;
    case "volume":
      sorted.sort((a, b) => {
        const diff = a.volume - b.volume;
        return diff !== 0 ? applyDir(diff) : byName(a, b);
      });
      break;
    case "recently-active":
      sorted.sort((a, b) => {
        const diff = a.last_active - b.last_active;
        return diff !== 0 ? applyDir(diff) : byName(a, b);
      });
      break;
    case "currently-playing":
      sorted.sort((a, b) => {
        const diff = Number(isPlaying(a)) - Number(isPlaying(b));
        if (diff !== 0) return applyDir(diff);
        return byName(a, b);
      });
      break;
    case "custom": {
      const order = new Map(
        customOrder.map((exe, index) => [exe.toLowerCase(), index]),
      );
      sorted.sort((a, b) => {
        const ai = order.get(a.exe.toLowerCase());
        const bi = order.get(b.exe.toLowerCase());
        if (ai !== undefined && bi !== undefined && ai !== bi) {
          return applyDir(ai - bi);
        }
        if (ai !== undefined && bi === undefined) return -1;
        if (ai === undefined && bi !== undefined) return 1;
        return byName(a, b);
      });
      break;
    }
    default:
      sorted.sort(byName);
      break;
  }
  return sorted;
}

export function defaultSortDir(mode: SortMode): SortDir {
  return mode === "name" || mode === "custom" ? "asc" : "desc";
}

/**
 * Moves `draggedExe` onto `targetExe` in the stored custom order, keeping
 * entries of apps that are not currently running.
 */
export function reorderCustomOrder(
  apps: AppInfo[],
  customOrder: string[],
  draggedExe: string,
  targetExe: string,
): string[] {
  const existing = customOrder.filter((e) => e.trim().length > 0);
  const known = new Set(existing.map((e) => e.toLowerCase()));
  const unknown = visibleApps(apps, "", "name", "asc", [])
    .map((a) => a.exe)
    .filter((e) => !known.has(e.toLowerCase()));
  const order = [...existing, ...unknown];
  const from = order.findIndex(
    (e) => e.toLowerCase() === draggedExe.toLowerCase(),
  );
  const to = order.findIndex(
    (e) => e.toLowerCase() === targetExe.toLowerCase(),
  );
  if (from < 0 || to < 0 || from === to) return order;
  const [item] = order.splice(from, 1);
  order.splice(to, 0, item);
  return order;
}
