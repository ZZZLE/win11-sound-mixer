//! Friendly naming and categorization for audio applications.

use std::collections::HashMap;
use std::ffi::c_void;
use std::sync::Mutex;

/// Cache of dynamically resolved (version info / window title) app names.
static RESOLVED_NAMES: Mutex<Option<HashMap<String, String>>> = Mutex::new(None);

fn prettify(exe: &str) -> String {
    let pretty = exe
        .split(['-', '_'])
        .filter(|p| !p.is_empty())
        .map(|p| {
            let mut c = p.chars();
            match c.next() {
                Some(f) => f.to_uppercase().collect::<String>() + c.as_str(),
                None => String::new(),
            }
        })
        .collect::<Vec<_>>()
        .join(" ");
    if pretty.is_empty() {
        exe.to_string()
    } else {
        pretty
    }
}

/// Map of well-known executables to friendly display names.
/// Returns `None` for unknown executables so callers can inspect version info
/// or window titles before falling back to the prettified executable name.
pub fn known_display_name(exe: &str) -> Option<String> {
    let key = exe.to_ascii_lowercase();
    let name = match key.as_str() {
        "system" => "System Sounds",
        "spotify" | "spotifynew" => "Spotify",
        "chrome" => "Google Chrome",
        "msedge" => "Microsoft Edge",
        "firefox" => "Firefox",
        "brave" => "Brave",
        "opera" => "Opera",
        "discord" => "Discord",
        "zoom" => "Zoom",
        "teams" => "Microsoft Teams",
        "slack" => "Slack",
        "obs64" | "obs32" => "OBS Studio",
        "vlc" => "VLC Media Player",
        "wmplayer" => "Media Player",
        "code" | "vscodium" => "VS Code",
        "steam" => "Steam",
        "epicgameslauncher" => "Epic Games",
        "valorant" => "VALORANT",
        "javaw" => "Minecraft",
        "cs2" => "Counter-Strike 2",
        "deezer" => "Deezer",
        "tidal" => "TIDAL",
        "soundcloud" => "SoundCloud",
        "yt-dlp" => "YouTube",
        "potplayer" | "potplayermini64" => "PotPlayer",
        "foobar2000" => "foobar2000",
        "aimp" => "AIMP",
        "signal" => "Signal",
        "telegram" => "Telegram",
        "whatsapp" => "WhatsApp",
        "guilded" => "Guilded",
        "mumble" => "Mumble",
        "voiceserver" | "ts3client_win64" => "TeamSpeak",
        "zenlesszonezero" => "绝区零",
        "gameviewer" | "gameviewerhealthd" => "UU远程",
        "yuanshen" | "genshinimpact" => "原神",
        "starrail" => "崩坏：星穹铁道",
        "starward" => "Starward",
        "weixin" | "wechat" => "微信",
        "qq" => "QQ",
        "wecom" | "wxwork" => "企业微信",
        "dingtalk" => "钉钉",
        "feishu" | "lark" => "飞书",
        "wemeetapp" | "tencentmeeting" => "腾讯会议",
        "cloudmusic" => "网易云音乐",
        "qqmusic" => "QQ音乐",
        "kugou" => "酷狗音乐",
        "bilibili" => "哔哩哔哩",
        "douyin" => "抖音",
        "quicker" => "Quicker",
        _ => return None,
    };
    Some(name.to_string())
}

/// Static friendly name for an executable (used where no PID is available,
/// such as excluded-apps settings or profile entries).
pub fn display_name(exe: &str) -> String {
    known_display_name(exe).unwrap_or_else(|| prettify(exe))
}

fn is_useful_version_name(value: &str, exe: &str) -> bool {
    let v = value.trim();
    if v.is_empty() || v.chars().count() > 64 {
        return false;
    }
    let lower = v.to_ascii_lowercase();
    if lower == exe.to_ascii_lowercase() {
        return false;
    }
    !matches!(
        lower.as_str(),
        "application"
            | "app"
            | "electron"
            | "tauri"
            | "program"
            | "setup"
            | "installer"
            | "launcher"
            | "runtime"
            | "system"
            | "unknown"
            | "python"
            | "java"
    )
}

unsafe fn query_version_string(block: *const c_void, block_len: usize, sub: &str) -> Option<String> {
    use windows::core::PCWSTR;
    use windows::Win32::Storage::FileSystem::VerQueryValueW;

    let wide: Vec<u16> = sub.encode_utf16().chain(std::iter::once(0)).collect();
    let mut ptr = std::ptr::null_mut::<c_void>();
    let mut len = 0u32;
    if !VerQueryValueW(block, PCWSTR(wide.as_ptr()), &mut ptr, &mut len).as_bool()
        || ptr.is_null()
    {
        return None;
    }
    let remaining = (block as usize + block_len).saturating_sub(ptr as usize);
    let max_chars = (remaining / 2).min(1024);
    if max_chars == 0 {
        return None;
    }
    let slice = std::slice::from_raw_parts(ptr as *const u16, max_chars);
    let n = slice.iter().position(|&c| c == 0).unwrap_or(slice.len());
    let value = String::from_utf16_lossy(&slice[..n]).trim().to_string();
    if value.is_empty() {
        None
    } else {
        Some(value)
    }
}

/// Reads the localized `FileDescription` / `ProductName` from an executable's
/// version resource. This is usually the proper software name (e.g. "UU远程").
pub fn version_friendly_name(path: &str) -> Option<String> {
    use windows::core::PCWSTR;
    use windows::Win32::Storage::FileSystem::{
        GetFileVersionInfoSizeW, GetFileVersionInfoW, VerQueryValueW,
    };

    if path.is_empty() {
        return None;
    }
    let wide: Vec<u16> = path.encode_utf16().chain(std::iter::once(0)).collect();
    unsafe {
        let mut handle = 0u32;
        let size = GetFileVersionInfoSizeW(PCWSTR(wide.as_ptr()), Some(&mut handle as *mut u32));
        if size == 0 {
            return None;
        }
        let mut data = vec![0u8; size as usize];
        if GetFileVersionInfoW(PCWSTR(wide.as_ptr()), None, size, data.as_mut_ptr() as *mut _)
            .is_err()
        {
            return None;
        }
        let block = data.as_ptr() as *const c_void;

        let mut langs: Vec<(u16, u16)> = Vec::new();
        let translation = "\\VarFileInfo\\Translation";
        let wide_tr: Vec<u16> = translation
            .encode_utf16()
            .chain(std::iter::once(0))
            .collect();
        let mut ptr = std::ptr::null_mut::<c_void>();
        let mut len = 0u32;
        if VerQueryValueW(block, PCWSTR(wide_tr.as_ptr()), &mut ptr, &mut len).as_bool()
            && !ptr.is_null()
        {
            let words = (len as usize / 2).min(64);
            let slice = std::slice::from_raw_parts(ptr as *const u16, words);
            for pair in slice.chunks_exact(2) {
                langs.push((pair[0], pair[1]));
            }
        }
        for fallback in [(0x0409u16, 0x04b0u16), (0x0804, 0x04b0)] {
            if !langs.contains(&fallback) {
                langs.push(fallback);
            }
        }

        let exe_key = std::path::Path::new(path)
            .file_stem()
            .map(|s| s.to_string_lossy().to_lowercase())
            .unwrap_or_default();
        for (lang, cp) in langs {
            for field in ["FileDescription", "ProductName"] {
                let query = format!("\\StringFileInfo\\{lang:04x}{cp:04x}\\{field}");
                if let Some(value) = query_version_string(block, data.len(), &query) {
                    if is_useful_version_name(&value, &exe_key) {
                        return Some(value.trim().to_string());
                    }
                }
            }
        }
    }
    None
}

struct TitleSearch {
    pid: u32,
    preferred: Option<String>,
    fallback: Option<String>,
}

unsafe extern "system" fn enum_window_title(hwnd: windows::Win32::Foundation::HWND, lparam: windows::Win32::Foundation::LPARAM) -> windows::core::BOOL {
    use windows::Win32::Foundation::TRUE;
    use windows::Win32::UI::WindowsAndMessaging::{
        GetWindowTextLengthW, GetWindowTextW, GetWindowThreadProcessId, IsWindowVisible,
    };

    let state = &mut *(lparam.0 as *mut TitleSearch);
    let mut pid = 0u32;
    GetWindowThreadProcessId(hwnd, Some(&mut pid as *mut u32));
    if pid != state.pid {
        return TRUE;
    }
    let len = GetWindowTextLengthW(hwnd);
    if len <= 0 {
        return TRUE;
    }
    let cap = (len as usize).min(256) + 1;
    let mut buf = vec![0u16; cap];
    let n = GetWindowTextW(hwnd, &mut buf);
    if n <= 0 {
        return TRUE;
    }
    let title = String::from_utf16_lossy(&buf[..n as usize]).trim().to_string();
    if title.is_empty() {
        return TRUE;
    }
    if IsWindowVisible(hwnd).as_bool() {
        if state.preferred.is_none() {
            state.preferred = Some(title);
        }
    } else if state.fallback.is_none() {
        state.fallback = Some(title);
    }
    TRUE
}

/// Returns the first visible top-level window title owned by `pid`.
pub fn window_title(pid: u32) -> Option<String> {
    use windows::Win32::Foundation::LPARAM;
    use windows::Win32::UI::WindowsAndMessaging::EnumWindows;

    if pid == 0 {
        return None;
    }
    let mut state = TitleSearch {
        pid,
        preferred: None,
        fallback: None,
    };
    unsafe {
        let _ = EnumWindows(
            Some(enum_window_title),
            LPARAM(&mut state as *mut TitleSearch as isize),
        );
    }
    state.preferred.or(state.fallback)
}

fn clean_window_title(title: &str, exe: &str) -> Option<String> {
    let t = title.trim();
    if t.is_empty() || t.chars().count() > 80 {
        return None;
    }
    let lower = t.to_ascii_lowercase();
    if lower == exe.to_ascii_lowercase() || lower.ends_with(".exe") {
        return None;
    }
    if matches!(
        lower.as_str(),
        "program manager"
            | "default ime"
            | "msctfime ui"
            | "windows input experience"
            | "application frame window"
    ) {
        return None;
    }
    Some(t.to_string())
}

/// Resolves a display name for a running application. Known apps use their
/// curated name; for everything else we prefer the executable's version-info
/// description, then a window title, then the prettified executable name.
pub fn resolve_display_name(exe: &str, pid: u32, path: Option<&str>) -> String {
    let key = exe.to_ascii_lowercase();
    if let Some(name) = known_display_name(&key) {
        return name;
    }
    if let Ok(guard) = RESOLVED_NAMES.lock() {
        if let Some(map) = guard.as_ref() {
            if let Some(name) = map.get(&key) {
                return name.clone();
            }
        }
    }

    let mut resolved: Option<String> = None;
    if let Some(p) = path {
        if let Some(name) = version_friendly_name(p) {
            resolved = Some(name);
        }
    }
    if resolved.is_none() && pid != 0 {
        if let Some(title) = window_title(pid) {
            if let Some(title) = clean_window_title(&title, &key) {
                resolved = Some(title);
            }
        }
    }
    match resolved {
        Some(name) => {
            if let Ok(mut guard) = RESOLVED_NAMES.lock() {
                guard.get_or_insert_with(HashMap::new).insert(key, name.clone());
            }
            name
        }
        None => prettify(exe),
    }
}

/// Human friendly category shown under each application row.
pub fn category(exe: &str) -> String {
    let key = exe.to_ascii_lowercase();
    match key.as_str() {
        "system" => "System".into(),
        "spotify" | "deezer" | "tidal" | "soundcloud" | "wmplayer" | "vlc" | "foobar2000"
        | "aimp" | "cloudmusic" | "qqmusic" | "kugou" => "Music & Media".into(),
        "chrome" | "msedge" | "firefox" | "brave" | "opera" => "Web Browser".into(),
        "discord" | "teams" | "signal" | "telegram" | "whatsapp" | "guilded" | "mumble"
        | "ts3client_win64" => "Voice Chat".into(),
        "zoom" => "Meetings".into(),
        "slack" => "Messaging".into(),
        "valorant" | "cs2" | "javaw" | "steam" | "epicgameslauncher" | "zenlesszonezero"
        | "yuanshen" | "genshinimpact" | "starrail" | "starward" => "Game".into(),
        "obs64" | "obs32" => "Streaming".into(),
        _ => "Application".into(),
    }
}

#[allow(dead_code)]
pub fn is_communication_app(exe: &str) -> bool {
    let key = exe.to_ascii_lowercase();
    matches!(
        key.as_str(),
        "discord" | "teams" | "zoom" | "slack" | "signal" | "telegram" | "guilded" | "mumble"
    )
}
