//! Tauri command layer — thin synchronous facade over the engine + store.

use crate::engine::{EngineHandle, EngineMsg};
use crate::store::Store;
use crate::types::*;
use serde_json::json;
use std::collections::BTreeMap;
use std::sync::atomic::Ordering;
use std::sync::Arc;
use tauri::{AppHandle, Emitter, Manager};

fn engine<'a>(app: &'a AppHandle) -> &'a EngineHandle {
    app.state::<EngineHandle>().inner()
}

fn excluded_infos(excluded_apps: &[String]) -> Vec<ExcludedAppInfo> {
    excluded_apps
        .iter()
        .map(|exe| ExcludedAppInfo {
            exe: exe.clone(),
            display_name: crate::naming::display_name(exe),
            category: crate::naming::category(exe),
        })
        .collect()
}

#[tauri::command]
pub fn get_state(
    app: AppHandle,
    store: tauri::State<'_, Arc<Store>>,
) -> Result<AppStateOut, String> {
    let handle = app.state::<EngineHandle>();
    let sh = handle.shared.lock().unwrap_or_else(|e| e.into_inner());
    let cfg = store.get();
    Ok(AppStateOut {
        devices: sh.devices.clone(),
        default_device_id: sh.default_id.clone(),
        output_device_id: sh.output_id.clone(),
        apps: sh.apps.clone(),
        master: sh.master.clone(),
        settings: cfg.settings.clone(),
        profiles: cfg.profiles.clone(),
        rules: cfg.rules.clone(),
        ducking: cfg.ducking.clone(),
        focus_apps: cfg.focus_apps.clone(),
        safety: cfg.safety.clone(),
        night_active: sh.night_active,
        focus_active: sh.focus_active,
        ducking_active: sh.ducking_active,
        shortcuts: cfg.shortcuts.clone(),
        quick_switch: cfg.quick_switch.clone(),
        excluded_apps: excluded_infos(&cfg.excluded_apps),
    })
}

#[tauri::command]
pub fn set_master_volume(app: AppHandle, volume: f32) {
    engine(&app).send(EngineMsg::SetMasterVolume(volume));
}

#[tauri::command]
pub fn set_master_mute(app: AppHandle, mute: bool) {
    engine(&app).send(EngineMsg::SetMasterMute(mute));
}

#[tauri::command]
pub fn set_app_volume(app: AppHandle, id: String, volume: f32) {
    engine(&app).send(EngineMsg::SetAppVolume { id, volume });
}

#[tauri::command]
pub fn set_app_mute(app: AppHandle, id: String, mute: bool) {
    engine(&app).send(EngineMsg::SetAppMute { id, mute });
}

#[tauri::command]
pub fn set_app_device(app: AppHandle, id: String, device_id: Option<String>) {
    engine(&app).send(EngineMsg::SetAppDevice { id, device_id });
}

#[tauri::command]
pub fn set_default_device(app: AppHandle, id: String) {
    engine(&app).send(EngineMsg::SetDefaultDevice(id));
}

#[tauri::command]
pub fn set_output_device(app: AppHandle, id: String) {
    engine(&app).send(EngineMsg::SetOutputDevice(id));
}

#[tauri::command]
pub fn refresh_audio(app: AppHandle) {
    engine(&app).send(EngineMsg::Refresh);
}

#[tauri::command]
pub fn save_settings(
    app: AppHandle,
    store: tauri::State<'_, Arc<Store>>,
    settings: Settings,
) -> Result<Settings, String> {
    let previous = store.get().settings;
    let launch_changed = previous.launch_on_startup != settings.launch_on_startup;
    store.update(|cfg| cfg.settings = settings.clone());
    if launch_changed {
        use tauri_plugin_autostart::ManagerExt as _;
        let autostart = app.autolaunch();
        let result = if settings.launch_on_startup {
            autostart.enable()
        } else {
            autostart.disable()
        };
        let _ = result;
    }
    let _ = app.emit("settings", json!({ "settings": settings }));
    Ok(store.get().settings)
}

#[tauri::command]
pub fn save_profiles(
    store: tauri::State<'_, Arc<Store>>,
    profiles: Vec<Profile>,
) -> Result<Vec<Profile>, String> {
    store.update(|cfg| cfg.profiles = profiles.clone());
    Ok(store.get().profiles)
}

#[tauri::command]
pub fn apply_profile(app: AppHandle, id: String) {
    engine(&app).send(EngineMsg::ApplyProfile(id));
}

/// Captures the current mixer state as a new profile.
#[tauri::command]
pub fn capture_profile(
    app: AppHandle,
    store: tauri::State<'_, Arc<Store>>,
    name: String,
    emoji: String,
    device_id: Option<String>,
) -> Result<Profile, String> {
    let handle = app.state::<EngineHandle>();
    let sh = handle
        .shared
        .lock()
        .map_err(|_| "engine lock poisoned".to_string())?;
    let apps = sh
        .apps
        .iter()
        .map(|a| ProfileApp {
            exe: a.exe.clone(),
            volume: a.volume,
            mute: a.mute,
        })
        .collect();
    let profile = Profile {
        id: uuid::Uuid::new_v4().to_string(),
        name,
        emoji,
        device_id,
        master_volume: Some(sh.master.volume),
        apps,
    };
    drop(sh);
    store.update(|cfg| cfg.profiles.insert(0, profile.clone()));
    Ok(profile)
}

#[tauri::command]
pub fn save_rules(
    store: tauri::State<'_, Arc<Store>>,
    rules: Vec<Rule>,
) -> Result<Vec<Rule>, String> {
    store.update(|cfg| cfg.rules = rules.clone());
    Ok(store.get().rules)
}

#[tauri::command]
pub fn set_focus(app: AppHandle, enabled: bool) {
    engine(&app).send(EngineMsg::SetFocus(enabled));
}

#[tauri::command]
pub fn save_focus_apps(
    store: tauri::State<'_, Arc<Store>>,
    focus_apps: Vec<FocusApp>,
) -> Result<Vec<FocusApp>, String> {
    store.update(|cfg| cfg.focus_apps = focus_apps.clone());
    Ok(store.get().focus_apps)
}

#[tauri::command]
pub fn save_ducking(
    store: tauri::State<'_, Arc<Store>>,
    ducking: DuckingConfig,
) -> Result<DuckingConfig, String> {
    store.update(|cfg| cfg.ducking = ducking.clone());
    Ok(store.get().ducking)
}

#[tauri::command]
pub fn save_safety(
    app: AppHandle,
    store: tauri::State<'_, Arc<Store>>,
    safety: SafetyConfig,
) -> Result<SafetyConfig, String> {
    store.update(|cfg| cfg.safety = safety.clone());
    engine(&app).send(EngineMsg::Refresh);
    Ok(store.get().safety)
}

#[tauri::command]
pub fn save_shortcuts(
    app: AppHandle,
    store: tauri::State<'_, Arc<Store>>,
    shortcuts: Vec<ShortcutBinding>,
) -> Result<Vec<ShortcutBinding>, String> {
    store.update(|cfg| cfg.shortcuts = shortcuts.clone());
    crate::shortcuts::register_all(&app)?;
    Ok(store.get().shortcuts)
}

#[tauri::command]
pub fn save_quick_switch(
    app: AppHandle,
    store: tauri::State<'_, Arc<Store>>,
    quick_switch: QuickSwitchDevices,
) -> Result<QuickSwitchDevices, String> {
    store.update(|cfg| cfg.quick_switch = quick_switch.clone());
    let saved = store.get().quick_switch;
    let _ = app.emit("quick-switch", json!({ "quick_switch": saved }));
    Ok(saved)
}

#[tauri::command]
pub fn save_excluded_apps(
    app: AppHandle,
    store: tauri::State<'_, Arc<Store>>,
    excluded_apps: Vec<String>,
) -> Result<Vec<ExcludedAppInfo>, String> {
    let mut cleaned: Vec<String> = Vec::new();
    for raw in excluded_apps {
        let exe = raw.trim().to_lowercase();
        if !exe.is_empty() && !cleaned.contains(&exe) {
            cleaned.push(exe);
        }
    }
    store.update(|cfg| cfg.excluded_apps = cleaned.clone());
    let infos = excluded_infos(&cleaned);
    let _ = app.emit("excluded-apps", json!({ "excluded_apps": infos }));
    engine(&app).send(EngineMsg::Refresh);
    Ok(infos)
}

#[tauri::command]
pub fn get_excluded_apps(
    store: tauri::State<'_, Arc<Store>>,
) -> Vec<ExcludedAppInfo> {
    excluded_infos(&store.get().excluded_apps)
}

#[tauri::command]
pub fn get_memory(store: tauri::State<'_, Arc<Store>>) -> BTreeMap<String, BTreeMap<String, f32>> {
    store.get().memory
}

#[tauri::command]
pub fn clear_memory(store: tauri::State<'_, Arc<Store>>) {
    store.update(|cfg| cfg.memory.clear());
}

#[tauri::command]
pub fn clear_app_memory(store: tauri::State<'_, Arc<Store>>, exe: String) {
    store.update(|cfg| {
        for (_, mem) in cfg.memory.iter_mut() {
            mem.remove(&exe);
        }
    });
}


// --- window management ------------------------------------------------------

#[tauri::command]
pub fn open_main_mixer(app: AppHandle) {
    if let Some(p) = app.get_webview_window("device-popup") {
        let _ = p.hide();
    }
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.show();
        let _ = w.unminimize();
        let _ = w.set_focus();
        crate::apply_window_chrome(&w);
    }
    if let Some(w) = app.get_webview_window("quick") {
        let _ = w.hide();
    }
    app.state::<crate::UiFlags>()
        .quick_pinned
        .store(false, Ordering::Relaxed);
}

#[tauri::command]
pub fn open_quick_mixer(app: AppHandle) {
    crate::tray::show_quick(&app);
}

#[tauri::command]
pub fn hide_quick_mixer(app: AppHandle) {
    if let Some(p) = app.get_webview_window("device-popup") {
        let _ = p.hide();
    }
    if let Some(w) = app.get_webview_window("quick") {
        let _ = w.hide();
    }
}

#[tauri::command]
pub fn resize_quick_mixer(app: AppHandle, height: f64) -> Result<(), String> {
    let Some(window) = app.get_webview_window("quick") else {
        return Ok(());
    };
    let target_height = height.clamp(180.0, 620.0);
    let scale = window.scale_factor().map_err(|e| e.to_string())?;
    let inner = window.inner_size().map_err(|e| e.to_string())?;
    let current_height = inner.height as f64 / scale;
    if (current_height - target_height).abs() < 1.0 {
        return Ok(());
    }
    let width_logical = inner.width as f64 / scale;
    let outer_before = window.outer_size().ok();
    let pos_before = window.outer_position().ok();
    window
        .set_size(tauri::LogicalSize::new(width_logical, target_height))
        .map_err(|e| e.to_string())?;
    // Keep the bottom edge anchored (the mini panel sits above the taskbar).
    if let (Some(outer), Some(pos)) = (outer_before, pos_before) {
        let new_height_physical = (target_height * scale).round() as i32;
        let delta = outer.height as i32 - new_height_physical;
        if delta != 0 {
            let _ = window.set_position(tauri::PhysicalPosition::new(
                pos.x,
                pos.y + delta,
            ));
        }
    }
    Ok(())
}

const DEVICE_POPUP_WIDTH: f64 = 288.0;

fn device_popup_work_area(window: &tauri::WebviewWindow) -> (f64, f64, f64, f64) {
    let monitor = window
        .current_monitor()
        .ok()
        .flatten()
        .or_else(|| window.primary_monitor().ok().flatten());
    if let Some(monitor) = monitor {
        let pos = monitor.position();
        let size = monitor.size();
        let scale = monitor.scale_factor();
        let margin = 8.0 * scale;
        // Keep the floating picker above the taskbar just like the mini panel.
        let taskbar = 48.0 * scale;
        (
            pos.x as f64 + margin,
            pos.y as f64 + margin,
            pos.x as f64 + size.width as f64 - margin,
            pos.y as f64 + size.height as f64 - taskbar - margin,
        )
    } else {
        (8.0, 8.0, 1920.0, 1032.0)
    }
}

#[tauri::command]
pub fn get_device_popup_state(app: AppHandle) -> Option<DevicePopupPayload> {
    app.state::<crate::DevicePopupState>()
        .payload
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .clone()
}

#[tauri::command]
pub fn open_device_popup(
    app: AppHandle,
    payload: DevicePopupPayload,
) -> Result<(), String> {
    if payload.target != "default" && payload.target != "app" {
        return Err("invalid device popup target".into());
    }
    if payload.target == "app"
        && payload
            .app_id
            .as_deref()
            .map(str::is_empty)
            .unwrap_or(true)
    {
        return Err("missing app id for device popup".into());
    }
    let popup_visible = app
        .get_webview_window("device-popup")
        .and_then(|popup| popup.is_visible().ok())
        .unwrap_or(false);
    let same_target = {
        let state = app.state::<crate::DevicePopupState>();
        let guard = state
            .payload
            .lock()
            .unwrap_or_else(|e| e.into_inner());
        guard
            .as_ref()
            .map(|current| {
                current.target == payload.target && current.app_id == payload.app_id
            })
            .unwrap_or(false)
    };
    // Clicking the same device selector again closes the floating picker.
    // Switching to another selector (master output -> app route, or to a
    // different app) simply retargets the open picker.
    if popup_visible && same_target {
        close_device_popup(app);
        return Ok(());
    }
    app.state::<crate::DevicePopupState>()
        .open_seq
        .fetch_add(1, Ordering::Relaxed);
    *app
        .state::<crate::DevicePopupState>()
        .payload
        .lock()
        .unwrap_or_else(|e| e.into_inner()) = Some(payload.clone());
    // Broadcast is intentional: the popup is a separate webview and only it
    // listens for this event; other windows ignore it.
    app.emit("device-popup-open", payload)
        .map_err(|e| e.to_string())?;
    // Show immediately with a reasonable height so the popup does not depend
    // on a hidden webview getting animation frames; the popup frontend then
    // measures its content and calls resize_device_popup with the exact size.
    show_device_popup_at(&app, 260.0, true)
}

fn show_device_popup_at(
    app: &AppHandle,
    height: f64,
    force_focus: bool,
) -> Result<(), String> {
    let height = height.clamp(120.0, 480.0);
    let payload = app
        .state::<crate::DevicePopupState>()
        .payload
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .clone()
        .ok_or_else(|| "device popup is not open".to_string())?;

    let popup = app
        .get_webview_window("device-popup")
        .ok_or_else(|| "device popup window not found".to_string())?;
    let was_visible = popup.is_visible().unwrap_or(false);
    let quick = app
        .get_webview_window("quick")
        .ok_or_else(|| "quick window not found".to_string())?;
    let scale = quick.scale_factor().map_err(|e| e.to_string())?;
    let origin = quick
        .inner_position()
        .or_else(|_| quick.outer_position())
        .map_err(|e| e.to_string())?;

    let anchor_left = origin.x as f64 + payload.anchor.left * scale;
    let anchor_top = origin.y as f64 + payload.anchor.top * scale;
    let anchor_bottom = origin.y as f64 + payload.anchor.bottom * scale;
    let popup_width = DEVICE_POPUP_WIDTH * scale;
    let popup_height = height * scale;
    let (left, top, right, bottom) = device_popup_work_area(&quick);

    let x = anchor_left.clamp(left, (right - popup_width).max(left));
    let gap = 6.0 * scale;
    let below = anchor_bottom + gap;
    let above = anchor_top - gap - popup_height;
    let y = if below + popup_height <= bottom {
        below
    } else if above >= top {
        above
    } else {
        (bottom - popup_height).max(top)
    };

    popup
        .set_size(tauri::PhysicalSize::new(
            popup_width.round() as u32,
            popup_height.round() as u32,
        ))
        .map_err(|e| e.to_string())?;
    popup
        .set_position(tauri::PhysicalPosition::new(
            x.round() as i32,
            y.round() as i32,
        ))
        .map_err(|e| e.to_string())?;
    if !was_visible {
        popup.show().map_err(|e| e.to_string())?;
        let _ = popup.unminimize();
        crate::apply_window_chrome(&popup);
    }
    // Only focus on open (or when becoming visible). Resizing an already
    // visible popup must not re-focus it, otherwise the webview focus event
    // could trigger another resize cycle.
    if force_focus || !was_visible {
        let _ = popup.set_focus();
    }
    Ok(())
}

#[tauri::command]
pub fn resize_device_popup(app: AppHandle, height: f64) -> Result<(), String> {
    show_device_popup_at(&app, height, false)
}

#[tauri::command]
pub fn close_device_popup(app: AppHandle) {
    app.state::<crate::DevicePopupState>()
        .open_seq
        .fetch_add(1, Ordering::Relaxed);
    if let Ok(mut guard) = app.state::<crate::DevicePopupState>().payload.lock() {
        *guard = None;
    }
    if let Some(popup) = app.get_webview_window("device-popup") {
        let _ = popup.hide();
    }
    if let Some(quick) = app.get_webview_window("quick") {
        if quick.is_visible().unwrap_or(false) {
            let _ = quick.set_focus();
        }
    }
}

#[tauri::command]
pub fn open_device_settings(app: AppHandle) {
    let _ = app.emit("navigate-page", json!({ "page": "devices" }));
    open_main_mixer(app);
}

#[tauri::command]
pub fn set_quick_pinned(app: AppHandle, pinned: bool) {
    app.state::<crate::UiFlags>()
        .quick_pinned
        .store(pinned, Ordering::Relaxed);
}

#[tauri::command]
pub fn set_tray_pinned(app: AppHandle, pinned: bool) {
    app.state::<crate::UiFlags>()
        .tray_pinned
        .store(pinned, Ordering::Relaxed);
}

#[tauri::command]
pub fn set_main_pinned(app: AppHandle, pinned: bool) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.set_always_on_top(pinned);
    }
}

#[tauri::command]
pub fn minimize_window(app: AppHandle, label: String) {
    if let Some(w) = app.get_webview_window(&label) {
        let _ = w.minimize();
    }
}

#[tauri::command]
pub fn toggle_maximize_window(app: AppHandle, label: String) {
    if let Some(w) = app.get_webview_window(&label) {
        let _ = if w.is_maximized().unwrap_or(false) {
            w.unmaximize()
        } else {
            w.maximize()
        };
    }
}

#[tauri::command]
pub fn quit_app(app: AppHandle) {
    app.exit(0);
}
