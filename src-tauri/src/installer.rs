//! Custom installer mode.
//!
//! The NSIS wrapper extracts the application as `mixero-installer.exe` and starts
//! it with `--installer --inner <inner Tauri NSIS installer>`. This module shows
//! the lightweight installer UI, detects the existing installation, closes a
//! running Mixero instance, runs the inner installer silently and handles the
//! desktop shortcut / launch / exit actions after installation.

use serde::Serialize;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;
use tauri::{App, AppHandle, Manager};

const UNINSTALL_KEY: &str = "Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Mixero";
const MANU_KEY: &str = "Software\\mixero\\Mixero";

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct InstallerInfo {
    pub new_version: String,
    pub installed_version: Option<String>,
    pub install_dir: String,
    /// "install" | "upgrade" | "reinstall"
    pub action: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub preview: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct InstallerResult {
    pub install_dir: String,
    pub killed: usize,
}

pub struct InstallerState {
    pub info: InstallerInfo,
    pub inner_setup: PathBuf,
    pub preview: Option<String>,
    pub installing: AtomicBool,
}

fn trim_reg_string(value: String) -> String {
    value.trim().trim_matches('"').trim().to_string()
}

#[cfg(windows)]
fn read_reg_string(
    root: windows::Win32::System::Registry::HKEY,
    subkey: &str,
    value: &str,
) -> Option<String> {
    use windows::core::PCWSTR;
    use windows::Win32::System::Registry::{RegGetValueW, RRF_RT_REG_EXPAND_SZ, RRF_RT_REG_SZ};

    let subkey_w: Vec<u16> = subkey.encode_utf16().chain(std::iter::once(0)).collect();
    let value_w: Vec<u16> = value.encode_utf16().chain(std::iter::once(0)).collect();
    let flags = RRF_RT_REG_SZ | RRF_RT_REG_EXPAND_SZ;

    let mut size: u32 = 0;
    let status = unsafe {
        RegGetValueW(
            root,
            PCWSTR(subkey_w.as_ptr()),
            PCWSTR(value_w.as_ptr()),
            flags,
            None,
            None,
            Some(&mut size),
        )
    };
    if status.0 != 0 || size == 0 {
        return None;
    }

    let mut buf: Vec<u16> = vec![0; (size as usize / 2) + 1];
    let mut actual = (buf.len() * 2) as u32;
    let status = unsafe {
        RegGetValueW(
            root,
            PCWSTR(subkey_w.as_ptr()),
            PCWSTR(value_w.as_ptr()),
            flags,
            None,
            Some(buf.as_mut_ptr() as *mut core::ffi::c_void),
            Some(&mut actual),
        )
    };
    if status.0 != 0 {
        return None;
    }

    let chars = (actual as usize / 2).min(buf.len());
    let text = String::from_utf16_lossy(&buf[..chars]);
    let text = text.trim_end_matches('\0').trim().to_string();
    if text.is_empty() {
        None
    } else {
        Some(text)
    }
}

#[cfg(not(windows))]
fn read_reg_string(
    _root: (),
    _subkey: &str,
    _value: &str,
) -> Option<String> {
    None
}

#[cfg(windows)]
fn install_inputs() -> (Option<String>, Option<String>) {
    use windows::Win32::System::Registry::{HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE};

    for root in [HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE] {
        if let Some(location) = read_reg_string(root, UNINSTALL_KEY, "InstallLocation") {
            let location = trim_reg_string(location);
            if !location.is_empty() {
                let version = read_reg_string(root, UNINSTALL_KEY, "DisplayVersion")
                    .map(trim_reg_string)
                    .filter(|value| !value.is_empty());
                return (Some(location), version);
            }
        }
    }

    // Older/internal installs may only have the manufacturer key.
    if let Some(location) = read_reg_string(HKEY_CURRENT_USER, MANU_KEY, "") {
        let location = trim_reg_string(location);
        if !location.is_empty() {
            return (Some(location), None);
        }
    }

    (None, None)
}

#[cfg(not(windows))]
fn install_inputs() -> (Option<String>, Option<String>) {
    (None, None)
}

fn default_install_dir() -> PathBuf {
    if let Some(local) = std::env::var_os("LOCALAPPDATA") {
        let path = PathBuf::from(local).join("Mixero");
        if !path.as_os_str().is_empty() {
            return path;
        }
    }
    if let Some(profile) = std::env::var_os("USERPROFILE") {
        return PathBuf::from(profile)
            .join("AppData")
            .join("Local")
            .join("Mixero");
    }
    PathBuf::from("Mixero")
}

fn detect_installation() -> (PathBuf, Option<String>, bool) {
    let (registered_dir, installed_version) = install_inputs();
    let install_dir = registered_dir
        .as_deref()
        .filter(|dir| !dir.is_empty())
        .map(PathBuf::from)
        .unwrap_or_else(default_install_dir);
    let has_existing =
        installed_version.is_some() || install_dir.join("mixero.exe").is_file();
    (install_dir, installed_version, has_existing)
}

fn parse_preview_arg() -> Option<String> {
    std::env::args()
        .find_map(|arg| arg.strip_prefix("--installer-preview=").map(str::to_string))
}

fn build_info(preview: Option<String>) -> InstallerInfo {
    let new_version = env!("CARGO_PKG_VERSION").to_string();
    let (install_dir, installed_version, has_existing) = detect_installation();
    let action = if !has_existing {
        "install"
    } else if installed_version.as_deref() == Some(new_version.as_str()) {
        "reinstall"
    } else {
        "upgrade"
    };
    InstallerInfo {
        new_version,
        installed_version,
        install_dir: install_dir.to_string_lossy().to_string(),
        action: action.to_string(),
        preview,
    }
}

fn current_installed_version() -> Option<String> {
    #[cfg(windows)]
    {
        use windows::Win32::System::Registry::{HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE};
        for root in [HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE] {
            if let Some(version) = read_reg_string(root, UNINSTALL_KEY, "DisplayVersion") {
                let version = trim_reg_string(version);
                if !version.is_empty() {
                    return Some(version);
                }
            }
        }
    }
    None
}

#[cfg(windows)]
fn terminate_running_mixero() -> Result<usize, String> {
    use windows::Win32::Foundation::CloseHandle;
    use windows::Win32::System::Diagnostics::ToolHelp::{
        CreateToolhelp32Snapshot, Process32FirstW, Process32NextW, PROCESSENTRY32W,
        TH32CS_SNAPPROCESS,
    };
    use windows::Win32::System::Threading::{OpenProcess, TerminateProcess, PROCESS_TERMINATE};

    unsafe {
        let snapshot = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0)
            .map_err(|err| format!("无法枚举正在运行的程序：{err}"))?;
        let mut entry = PROCESSENTRY32W {
            dwSize: std::mem::size_of::<PROCESSENTRY32W>() as u32,
            ..Default::default()
        };
        let mut killed = 0usize;
        let own_pid = std::process::id();

        if Process32FirstW(snapshot, &mut entry).is_ok() {
            loop {
                let len = entry
                    .szExeFile
                    .iter()
                    .position(|&ch| ch == 0)
                    .unwrap_or(entry.szExeFile.len());
                let name = String::from_utf16_lossy(&entry.szExeFile[..len]);
                let pid = entry.th32ProcessID;
                if name.eq_ignore_ascii_case("mixero.exe") && pid != 0 && pid != own_pid {
                    if let Ok(handle) = OpenProcess(PROCESS_TERMINATE, false, pid) {
                        if TerminateProcess(handle, 0).is_ok() {
                            killed += 1;
                        }
                        let _ = CloseHandle(handle);
                    }
                }
                if Process32NextW(snapshot, &mut entry).is_err() {
                    break;
                }
            }
        }
        let _ = CloseHandle(snapshot);
        Ok(killed)
    }
}

#[cfg(not(windows))]
fn terminate_running_mixero() -> Result<usize, String> {
    Ok(0)
}

fn run_install(
    inner_setup: PathBuf,
    install_dir: PathBuf,
    new_version: String,
) -> Result<InstallerResult, String> {
    if !inner_setup.is_file() {
        return Err("安装组件缺失，请重新下载安装包。".into());
    }

    // The inner Tauri installer also stops Mixero in silent mode, but closing
    // it here makes upgrades deterministic and lets us release file handles
    // before the inner installer starts copying files.
    let killed = terminate_running_mixero().unwrap_or(0);
    std::thread::sleep(Duration::from_millis(if killed > 0 { 350 } else { 80 }));

    let mut command = Command::new(&inner_setup);
    command.arg("/S");
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        // NSIS requires /D= to be the final argument and unquoted, even when
        // the directory contains spaces.
        command.raw_arg(format!("/D={}", install_dir.to_string_lossy()));
    }

    let status = command
        .status()
        .map_err(|err| format!("无法启动安装组件：{err}"))?;
    if !status.success() {
        return Err(format!(
            "安装程序未完成（退出码 {}）。请关闭 Mixero 后重试。",
            status.code().unwrap_or(-1)
        ));
    }

    if !install_dir.join("mixero.exe").is_file() {
        return Err(format!(
            "安装未完成：未在 {} 找到 mixero.exe。",
            install_dir.display()
        ));
    }
    if let Some(version) = current_installed_version() {
        if version != new_version {
            return Err(format!(
                "安装校验失败：当前版本为 {version}，期望版本为 {new_version}。"
            ));
        }
    }

    Ok(InstallerResult {
        install_dir: install_dir.to_string_lossy().to_string(),
        killed,
    })
}

fn ps_escape(value: &str) -> String {
    value.replace('\'', "''")
}

fn apply_desktop_shortcut(
    app: &AppHandle,
    install_dir: &str,
    create: bool,
) -> Result<(), String> {
    let desktop = app
        .path()
        .desktop_dir()
        .map_err(|err| format!("无法定位桌面目录：{err}"))?;
    let shortcut = desktop.join("Mixero.lnk");

    if !create {
        if shortcut.exists() {
            std::fs::remove_file(&shortcut)
                .map_err(|err| format!("无法删除桌面快捷方式：{err}"))?;
        }
        return Ok(());
    }

    let exe = Path::new(install_dir).join("mixero.exe");
    if !exe.is_file() {
        return Err("未找到已安装的 Mixero.exe，无法创建快捷方式。".into());
    }
    if shortcut.exists() {
        return Ok(());
    }

    let script = format!(
        "$ErrorActionPreference='Stop';$ws=New-Object -ComObject WScript.Shell;$sc=$ws.CreateShortcut('{}');$sc.TargetPath='{}';$sc.WorkingDirectory='{}';$sc.IconLocation='{}',0;$sc.Description='Mixero';$sc.Save()",
        ps_escape(&shortcut.to_string_lossy()),
        ps_escape(&exe.to_string_lossy()),
        ps_escape(install_dir),
        ps_escape(&exe.to_string_lossy()),
    );
    let mut command = Command::new("powershell");
    command.args([
        "-NoProfile",
        "-NonInteractive",
        "-ExecutionPolicy",
        "Bypass",
        "-Command",
        &script,
    ]);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x08000000); // CREATE_NO_WINDOW
    }
    let status = command
        .status()
        .map_err(|err| format!("无法创建桌面快捷方式：{err}"))?;
    if !status.success() {
        return Err("无法创建桌面快捷方式。".into());
    }
    Ok(())
}

#[tauri::command]
pub fn get_installer_info(app: AppHandle) -> Option<InstallerInfo> {
    if let Some(state) = app.try_state::<InstallerState>() {
        return Some(state.info.clone());
    }
    // Config windows are created before the setup hook runs, so the frontend
    // can invoke this command before `InstallerState` has been managed.
    if std::env::args().any(|arg| arg == "--installer") {
        return Some(build_info(parse_preview_arg()));
    }
    None
}

fn configure_main_window(window: &tauri::WebviewWindow) {
    let _ = window.set_resizable(false);
    let _ = window.set_min_size(None::<tauri::Size>);
    let _ = window.set_size(tauri::LogicalSize::new(627.0, 483.0));
    let _ = window.set_title("Mixero 安装");
    let _ = window.set_theme(Some(tauri::Theme::Light));
    let _ = window.set_background_color(Some(tauri::window::Color(236, 239, 244, 255)));
    let _ = window.center();
    crate::apply_window_chrome(window);
}

/// The main window starts hidden in installer mode. The installer frontend
/// calls this once React has rendered its first frame.
#[tauri::command]
pub fn installer_show_window(app: AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        configure_main_window(&window);
        let _ = window.show();
        let _ = window.set_focus();
        crate::apply_window_chrome(&window);
    }
}

#[tauri::command]
pub async fn installer_run(app: AppHandle) -> Result<InstallerResult, String> {
    let (inner_setup, install_dir, new_version, preview) = {
        let state = app
            .try_state::<InstallerState>()
            .ok_or_else(|| "安装器状态不存在".to_string())?;
        (
            state.inner_setup.clone(),
            PathBuf::from(&state.info.install_dir),
            state.info.new_version.clone(),
            state.preview.clone(),
        )
    };
    if preview.is_some() {
        return Err("当前为界面预览模式，不会执行安装。".into());
    }

    if let Some(state) = app.try_state::<InstallerState>() {
        state.installing.store(true, Ordering::SeqCst);
    }
    let joined = tauri::async_runtime::spawn_blocking(move || {
        run_install(inner_setup, install_dir, new_version)
    })
    .await;
    if let Some(state) = app.try_state::<InstallerState>() {
        state.installing.store(false, Ordering::SeqCst);
    }
    joined.map_err(|err| format!("安装任务异常：{err}"))?
}

#[tauri::command]
pub fn installer_finish(
    app: AppHandle,
    create_shortcut: bool,
    launch: bool,
) -> Result<(), String> {
    let (install_dir, preview) = {
        let state = app
            .try_state::<InstallerState>()
            .ok_or_else(|| "安装器状态不存在".to_string())?;
        (state.info.install_dir.clone(), state.preview.clone())
    };

    if preview.is_some() {
        app.exit(0);
        return Ok(());
    }

    apply_desktop_shortcut(&app, &install_dir, create_shortcut)?;

    if launch {
        let exe = Path::new(&install_dir).join("mixero.exe");
        Command::new(&exe)
            .current_dir(&install_dir)
            .spawn()
            .map_err(|err| format!("无法启动 Mixero：{err}"))?;
    }
    app.exit(0);
    Ok(())
}

#[tauri::command]
pub fn installer_exit(app: AppHandle) {
    if let Some(state) = app.try_state::<InstallerState>() {
        if state.installing.load(Ordering::SeqCst) {
            return;
        }
    }
    app.exit(0);
}

pub fn setup(
    app: &mut App,
    inner_setup: Option<PathBuf>,
    preview: Option<String>,
) -> Result<(), Box<dyn std::error::Error>> {
    let info = build_info(preview.clone());
    app.manage(InstallerState {
        info,
        inner_setup: inner_setup.unwrap_or_default(),
        preview,
        installing: AtomicBool::new(false),
    });

    let main = app
        .get_webview_window("main")
        .ok_or_else(|| std::io::Error::new(std::io::ErrorKind::NotFound, "main window not found"))?;
    configure_main_window(&main);

    let handle = app.handle().clone();
    main.on_window_event(move |event| {
        if let tauri::WindowEvent::CloseRequested { api, .. } = event {
            api.prevent_close();
            if let Some(state) = handle.try_state::<InstallerState>() {
                if state.installing.load(Ordering::SeqCst) {
                    return;
                }
            }
            handle.exit(0);
        }
    });

    // Safety net: if the frontend fails before calling installer_show_window,
    // still show the installer window instead of leaving it hidden forever.
    let fallback = app.handle().clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_millis(1500));
        let inner = fallback.clone();
        let _ = fallback.run_on_main_thread(move || {
            if let Some(window) = inner.get_webview_window("main") {
                if !window.is_visible().unwrap_or(false) {
                    let _ = window.show();
                    let _ = window.set_focus();
                    crate::apply_window_chrome(&window);
                }
            }
        });
    });

    Ok(())
}
