//! Mixero — premium Windows audio mixer.

mod commands;
mod engine;
mod icons;
mod installer;
mod naming;
mod policy;
mod shortcuts;
mod store;
mod tray;
mod types;

use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::path::PathBuf;
use std::time::Duration;
use tauri::{Manager, WindowEvent};

/// UI flags shared between commands and window event handlers.
pub struct UiFlags {
    pub quick_pinned: AtomicBool,
    pub tray_pinned: AtomicBool,
}

/// The device picker that floats outside the mini panel needs to know which
/// picker was opened (master output or an app route) and where to anchor.
pub struct DevicePopupState {
    pub payload: Mutex<Option<types::DevicePopupPayload>>,
    /// Incremented whenever the picker is opened, retargeted, or closed. A
    /// deferred focus-loss hide is only allowed to run if it still belongs to
    /// the same open request.
    pub open_seq: AtomicU64,
}

#[cfg(windows)]
fn apply_window_shadow_attributes(hwnd: windows::Win32::Foundation::HWND) {
    use windows::Win32::Graphics::Dwm::{
        DwmExtendFrameIntoClientArea, DwmSetWindowAttribute, DWMNCRP_DISABLED,
        DWMWA_BORDER_COLOR, DWMWA_COLOR_NONE, DWMWA_NCRENDERING_POLICY,
        DWMWA_WINDOW_CORNER_PREFERENCE, DWMWCP_DONOTROUND,
    };
    use windows::Win32::UI::Controls::MARGINS;
    use windows::Win32::UI::WindowsAndMessaging::{
        SetWindowPos, SWP_FRAMECHANGED, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE,
        SWP_NOZORDER,
    };
    let pref = DWMWCP_DONOTROUND.0 as u32;
    let policy = DWMNCRP_DISABLED.0 as u32;
    let border = DWMWA_COLOR_NONE;
    let margins = MARGINS::default();
    unsafe {
        // DWM's native shadow for frameless windows is fixed-size and much
        // heavier than the app's design. Non-client rendering must be
        // disabled and corners set to DONOTROUND to remove that shadow;
        // DWM rounded corners would bring the shadow back. We clip rounded
        // corners ourselves with SetWindowRgn instead (see below).
        let _ = DwmSetWindowAttribute(
            hwnd,
            DWMWA_NCRENDERING_POLICY,
            &policy as *const u32 as *const _,
            4,
        );
        let _ = DwmSetWindowAttribute(
            hwnd,
            DWMWA_WINDOW_CORNER_PREFERENCE,
            &pref as *const u32 as *const _,
            4,
        );
        let _ = DwmSetWindowAttribute(
            hwnd,
            DWMWA_BORDER_COLOR,
            &border as *const u32 as *const _,
            4,
        );
        let _ = DwmExtendFrameIntoClientArea(hwnd, &margins);
        let _ = SetWindowPos(
            hwnd,
            None,
            0,
            0,
            0,
            0,
            SWP_FRAMECHANGED
                | SWP_NOACTIVATE
                | SWP_NOMOVE
                | SWP_NOSIZE
                | SWP_NOZORDER,
        );
    }
}

#[cfg(windows)]
fn apply_window_region(
    hwnd: windows::Win32::Foundation::HWND,
    width: u32,
    height: u32,
    scale_factor: f64,
    maximized: bool,
) {
    use windows::Win32::Graphics::Gdi::{CreateRoundRectRgn, SetWindowRgn};
    if width == 0 || height == 0 {
        return;
    }
    unsafe {
        if maximized {
            let _ = SetWindowRgn(hwnd, None, true);
            return;
        }
        let radius = (8.0 * scale_factor).round().max(1.0) as i32;
        let region = CreateRoundRectRgn(
            0,
            0,
            width as i32 + 1,
            height as i32 + 1,
            radius * 2,
            radius * 2,
        );
        if region.is_invalid() {
            return;
        }
        if SetWindowRgn(hwnd, Some(region), true) == 0 {
            // SetWindowRgn only takes ownership when it succeeds.
            let _ = windows::Win32::Graphics::Gdi::DeleteObject(region.into());
        }
    }
}

#[cfg(windows)]
pub(crate) fn apply_window_chrome(window: &tauri::WebviewWindow) {
    if let Ok(hwnd) = window.hwnd() {
        apply_window_shadow_attributes(hwnd);
        let scale = window.scale_factor().unwrap_or(1.0);
        let size = window.outer_size().unwrap_or(tauri::PhysicalSize::new(0, 0));
        let maximized = window.is_maximized().unwrap_or(false);
        apply_window_region(hwnd, size.width, size.height, scale, maximized);
    }
}

#[cfg(not(windows))]
pub(crate) fn apply_window_chrome(_window: &tauri::WebviewWindow) {}

#[cfg(windows)]
pub(crate) fn update_window_region(window: &tauri::Window) {
    if let Ok(hwnd) = window.hwnd() {
        let scale = window.scale_factor().unwrap_or(1.0);
        let size = window.outer_size().unwrap_or(tauri::PhysicalSize::new(0, 0));
        let maximized = window.is_maximized().unwrap_or(false);
        apply_window_region(hwnd, size.width, size.height, scale, maximized);
    }
}

#[cfg(not(windows))]
pub(crate) fn update_window_region(_window: &tauri::Window) {}

pub fn run() {
    let args: Vec<String> = std::env::args().collect();
    let installer_mode = args.iter().any(|arg| arg == "--installer");
    let silent_startup = args.iter().any(|arg| arg == "--silent");
    let inner_setup = args
        .iter()
        .position(|arg| arg == "--inner")
        .and_then(|index| args.get(index + 1))
        .map(PathBuf::from);
    let installer_preview = args
        .iter()
        .find_map(|arg| arg.strip_prefix("--installer-preview=").map(str::to_string));

    tauri::Builder::default()
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, shortcut, event| {
                    if event.state() == tauri_plugin_global_shortcut::ShortcutState::Pressed {
                        shortcuts::handle_shortcut_event(app, shortcut);
                    }
                })
                .build(),
        )
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            Some(vec!["--silent"]),
        ))
        .setup(move |app| {
            // Apply the frameless window styling (rounded corners without the
            // heavy native DWM shadow) to every config window.
            for label in ["main", "quick", "tray", "device-popup"] {
                if let Some(w) = app.get_webview_window(label) {
                    apply_window_chrome(&w);
                }
            }

            if installer_mode {
                return installer::setup(app, inner_setup, installer_preview);
            }

            let data_dir = app
                .path()
                .app_data_dir()
                .expect("failed to resolve app data dir");
            // Keep the user's configuration in %APPDATA%\Mixero instead of the
            // identifier directory (%APPDATA%\com.mixero.app), which the NSIS
            // uninstaller deletes when "delete app data" is selected. The old
            // config is migrated automatically on first start.
            let stable_dir = app
                .path()
                .config_dir()
                .expect("failed to resolve config dir")
                .join("Mixero");
            let store = Arc::new(store::Store::load(&stable_dir, Some(&data_dir)));
            app.manage(store.clone());

            // Re-apply the persisted autostart choice on every launch. This
            // restores the Run entry removed by the uninstaller during a
            // reinstall and updates it when the install path changes.
            {
                use tauri_plugin_autostart::ManagerExt as _;
                let autostart = app.autolaunch();
                if store.get().settings.launch_on_startup {
                    if let Err(err) = autostart.enable() {
                        eprintln!("[mixero:config] failed to enable autostart: {err}");
                    }
                } else {
                    let _ = autostart.disable();
                }
            }

            let engine_handle = engine::spawn(app.handle().clone(), store.clone(), data_dir);
            app.manage(engine_handle);

            app.manage(UiFlags {
                quick_pinned: AtomicBool::new(false),
                tray_pinned: AtomicBool::new(false),
            });
            app.manage(DevicePopupState {
                payload: Mutex::new(None),
                open_seq: AtomicU64::new(0),
            });

            tray::setup_tray(app)?;
            shortcuts::register_all(app.handle())
                .map_err(|e| std::io::Error::new(std::io::ErrorKind::Other, e))?;

            // Main window: close to tray instead of exiting.
            if let Some(main) = app.get_webview_window("main") {
                let h = app.handle().clone();
                main.on_window_event(move |event| {
                    if let WindowEvent::CloseRequested { api, .. } = event {
                        api.prevent_close();
                        if let Some(w) = h.get_webview_window("main") {
                            let _ = w.hide();
                        }
                    }
                });
            }

            // Popups hide when they lose focus unless pinned.
            for label in ["quick", "tray"] {
                if let Some(w) = app.get_webview_window(label) {
                    let h = app.handle().clone();
                    let label = label.to_string();
                    w.on_window_event(move |event| {
                        if let WindowEvent::Focused(false) = event {
                            let flags = h.state::<UiFlags>();
                            let pinned = match label.as_str() {
                                "quick" => flags.quick_pinned.load(Ordering::Relaxed),
                                _ => flags.tray_pinned.load(Ordering::Relaxed),
                            };
                            if !pinned {
                                // Opening the floating device picker moves focus
                                // away from the mini panel; keep it alive until
                                // the picker closes.
                                let popup_open = label == "quick"
                                    && h.get_webview_window("device-popup")
                                        .and_then(|w| w.is_visible().ok())
                                        .unwrap_or(false);
                                if popup_open {
                                    return;
                                }
                                if let Some(win) = h.get_webview_window(&label) {
                                    let _ = win.hide();
                                }
                            }
                        }
                    });
                }
            }

            // Device picker popup: hide when it loses focus. If focus moved to
            // the mini panel, keep the popup open for a moment so the mini
            // panel's click handler can decide: the same device trigger toggles
            // it closed, while a click anywhere else closes the picker too.
            if let Some(popup) = app.get_webview_window("device-popup") {
                let h = app.handle().clone();
                popup.on_window_event(move |event| {
                    if let WindowEvent::Focused(false) = event {
                        let seq = h
                            .state::<DevicePopupState>()
                            .open_seq
                            .load(Ordering::Relaxed);
                        let delayed = h.clone();
                        std::thread::spawn(move || {
                            std::thread::sleep(Duration::from_millis(80));
                            let inner = delayed.clone();
                            let _ = delayed.run_on_main_thread(move || {
                                let Some(win) = inner.get_webview_window("device-popup") else {
                                    return;
                                };
                                if !win.is_visible().unwrap_or(false) {
                                    return;
                                }
                                if inner
                                    .state::<DevicePopupState>()
                                    .open_seq
                                    .load(Ordering::Relaxed)
                                    != seq
                                {
                                    return;
                                }
                                if win.is_focused().unwrap_or(false) {
                                    return;
                                }
                                let quick = inner.get_webview_window("quick");
                                // Focus moved to the mini panel; its click
                                // handler will either toggle the picker closed
                                // or close it as an outside click.
                                if quick
                                    .as_ref()
                                    .map(|q| q.is_focused().unwrap_or(false))
                                    .unwrap_or(false)
                                {
                                    return;
                                }
                                let _ = win.hide();
                                if let Ok(mut guard) =
                                    inner.state::<DevicePopupState>().payload.lock()
                                {
                                    *guard = None;
                                }
                                let flags = inner.state::<UiFlags>();
                                if flags.quick_pinned.load(Ordering::Relaxed) {
                                    return;
                                }
                                if let Some(quick) = quick {
                                    if quick.is_visible().unwrap_or(false)
                                        && !quick.is_focused().unwrap_or(false)
                                    {
                                        let _ = quick.hide();
                                    }
                                }
                            });
                        });
                    }
                });
            }

            // The main window starts hidden so installer mode can reuse the
            // same window without flashing the normal mixer UI.
            // Silent autostart launches keep it hidden and only show the tray
            // icon; opening Mixero manually still shows the main window.
            if !silent_startup {
                if let Some(main) = app.get_webview_window("main") {
                    let _ = main.show();
                    let _ = main.set_focus();
                    apply_window_chrome(&main);
                }
            }

            Ok(())
        })
        .on_window_event(|window, event| {
            if matches!(
                event,
                WindowEvent::Resized(_) | WindowEvent::ScaleFactorChanged { .. }
            ) {
                update_window_region(window);
            }
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_state,
            commands::set_master_volume,
            commands::set_master_mute,
            commands::set_app_volume,
            commands::set_app_mute,
            commands::set_app_device,
            commands::set_default_device,
            commands::set_output_device,
            commands::refresh_audio,
            commands::save_settings,
            commands::save_profiles,
            commands::apply_profile,
            commands::capture_profile,
            commands::save_rules,
            commands::set_focus,
            commands::save_focus_apps,
            commands::save_ducking,
            commands::save_safety,
            commands::save_shortcuts,
            commands::save_quick_switch,
            commands::save_excluded_apps,
            commands::get_excluded_apps,
            commands::get_memory,
            commands::clear_memory,
            commands::clear_app_memory,
            commands::open_main_mixer,
            commands::open_quick_mixer,
            commands::hide_quick_mixer,
            commands::resize_quick_mixer,
            commands::get_device_popup_state,
            commands::open_device_popup,
            commands::resize_device_popup,
            commands::close_device_popup,
            commands::open_device_settings,
            commands::set_quick_pinned,
            commands::set_tray_pinned,
            commands::set_main_pinned,
            commands::minimize_window,
            commands::toggle_maximize_window,
            commands::quit_app,
            installer::get_installer_info,
            installer::installer_show_window,
            installer::installer_run,
            installer::installer_finish,
            installer::installer_exit,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Mixero");
}
