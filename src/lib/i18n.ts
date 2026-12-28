export type Language = "en" | "zh-CN";

const STORAGE_KEY = "mixero.language";

const dict: Record<Language, Record<string, string>> = {
  en: {},
      "zh-CN": {
    "Control your audio environment": "掌控你的音频环境",
    "Output device": "输出设备",
    "Master Volume": "主音量",
    "Sort by": "排序方式",
    "Application": "应用程序",
    "Web Browser": "网页浏览器",
    "Choose where this plays": "选择播放设备",
    "Where {name} should play": "选择 {name} 的播放设备",
    "Routing": "路由",
    "Send each app to any output. Volume is remembered per device.": "将每个应用发送到任意输出设备，并按设备记忆音量。",
    "Change the default output or set a maximum volume per device.": "更改默认输出设备或为每个设备设置最大音量。",
    "Refresh devices": "刷新设备",
    "No limit": "无限制",
    "No limit set": "未设限",
    "max": "上限",
    "Remove limit": "移除上限",
    "Night quiet hours: max {max}%": "夜间静音时段：上限 {max}%",
    "Set as default": "设为默认",
    "Example: “When Discord starts, set its volume to 75% and route it to Headphones.”": "示例：“当 Discord 启动时，将音量设为 75% 并路由到耳机。”",
    "Add rule": "添加规则",
    "Create your first rule": "创建第一条规则",
    "Set the perfect volumes once, then switch between Gaming, Work and Music with a single click.": "一次调好理想音量，一键在游戏、工作和音乐之间切换。",
    "Capture current mix": "保存当前混音",
    "Everything that is playing right now is captured, ready to restore later with one click.": "记录当前所有正在播放的应用音量，之后一键恢复。",
    "Name": "名称",
    "Icon": "图标",
    "Send this profile's audio here": "将此场景的音频发送到这里",
    "Include {name}": "包含 {name}",
    "My mix": "我的混音",
    "custom output": "自定义输出",
    "master {pct}%": "主音量 {pct}%",
    " copy": " 副本",
    "Between {start} and {end}, master volume caps at {max}%.": "在 {start} 至 {end} 之间，主音量上限为 {max}%。",
    "Background apps drop to {pct}% when a trigger app makes sound.": "当触发应用发声时，后台应用音量降至 {pct}%。",
    "Example: Spotify at 45% on Speakers, 72% on Headphones. Switch the output and Spotify follows automatically.": "例如：Spotify 在扬声器上为 45%，在耳机上为 72%。切换输出设备后会自动跟随。",
    "Tip: A shortcut needs at least one modifier (Ctrl, Alt, Win...).": "提示：快捷键至少需要一个修饰键（Ctrl、Alt、Win…）。",
    "Reset defaults": "恢复默认",
    "{keys} is already assigned to another shortcut.": "{keys} 已被其他快捷键占用。",
    "Record a new shortcut for {label}": "为 {label} 录制新快捷键",
    "Toggle {label}": "切换 {label}",
    "toggles the compact Quick Mixer overlay — always on top, ready in a keystroke.": "呼出紧凑的快速混音器浮窗 — 始终置顶，一键可达。",
    "Volume shortcuts step by 5%, so a quick press is never dramatic.": "音量快捷键以 5% 为步进，短按不会突然变化。",
    "Shortcuts are registered when you change them — no restart needed.": "修改快捷键后立即生效，无需重启。",
    "One-click audio environments.": "一键切换的音频环境。",
    "Active": "生效中",
    "Duplicate profile": "复制预设",
    "Save current mix as a profile": "将当前混音保存为预设",
    "Gaming": "游戏",
    "List view": "列表视图",
    "Grid view": "网格视图",
    "How they work": "快捷键说明",
    "A quick reference for what each hotkey does.": "每个快捷键作用的快速参考。",
    "Volume": "音量",
    "No output devices found": "未找到输出设备",
    "Ctrl Alt M": "Ctrl Alt M",
    "Volumes are recalled automatically when you switch outputs.": "切换输出设备时会自动恢复对应的音量设置。",
    "Select Output Device": "选择输出设备",
    "Keep on top": "置顶",
    "Unpin on top": "取消置顶",
    "Unpin": "取消置顶",
    "Minimize": "最小化",
    "Maximize": "最大化",
    "Close (to tray)": "关闭（最小化到托盘）",
    "Close": "关闭",
    "Quit": "退出",
    "Mixer": "混音器",
    "Devices": "设备",
    "Profiles": "场景预设",
    "Rules": "自动化规则",
    "Settings": "设置",
    "Shortcuts": "快捷键",
    "General": "常规",
    "About": "关于",
    "Theme": "主题",
    "Refresh": "刷新",
    "Remove": "移除",
    "Default": "默认",
    "Muted": "已静音",
    "Mini Mode": "迷你模式",
    "Toggle Mini Mode": "切换迷你模式",
    "Clear search": "清除搜索",
    "Search applications...": "搜索应用…",
    "Select…": "请选择…",
    "Mixero": "Mixero",
    "UI Rendering Error": "界面渲染错误",
    "Loading...": "加载中…",
    "Waking up the mixer…": "正在启动混音器…",
    "Open Mixer": "打开混音器",
    "Master Mute": "主音量静音",
    "Output Device": "输出设备",
    "Speakers": "扬声器",
    "Open Full Mixer": "打开完整混音器",
    "No active apps": "暂无活跃应用",
    "Playing apps will show up here": "正在播放的应用会显示在这里",
    "Mixer is starting up…": "混音器正在启动…",
    "Set volume": "设置音量",
    "Set mute": "设置静音",
    "Set output": "设置输出",
    "Activate profile": "激活场景预设",
    "App starts": "应用启动",
    "Device connects": "设备连接",
    "Unmuted": "未静音",
    "Route to this output": "路由到该输出设备",
    "Choose a profile…": "选择场景预设…",
    "Automation rule": "自动化规则",
    "Remove action": "删除动作",
    "WHEN": "当",
    "THEN": "则",
    "AND": "并且",
    "starts": "启动",
    "connects": "连接",
    "A device": "某设备",
    "An app": "某应用",
    "No rules yet": "还没有自动化规则",
    "Tune Mixero to your ears.": "按你的习惯调整 Mixero。",
    "Appearance, startup and global behavior.": "外观、启动与全局行为。",
    "Follow Windows or pick one.": "跟随 Windows 或手动选择。",
    "Dark": "深色",
    "Light": "浅色",
    "System": "跟随系统",
    "Language": "界面语言",
    "Choose the display language.": "选择界面显示语言。",
    "Launch at startup": "开机启动",
    "Start Mixero quietly with Windows.": "随 Windows 静默启动 Mixero。",
    "Per-device memory": "按设备记忆音量",
    "Remember each app's volume for every output device.": "为每个输出设备分别记住各应用的音量。",
    "Focus Audio": "专注音频",
    "One click that mutes the background and leaves just what you need.": "一键静音背景程序，只留下你需要的声音。",
    "Active now": "已启用",
    "Ready": "就绪",
    "Add apps to shape your Focus scene.": "添加应用来定制你的专注场景。",
    "Add an app to focus…": "添加专注应用…",
    "Apps not listed are muted during Focus.": "未列出的应用在专注模式下会被静音。",
    "Smart ducking": "智能压低背景音",
    "Automatically lower background music while you talk.": "说话时自动压低背景音乐。",
    "Ducking now": "正在压低",
    "Enabled": "已启用",
    "Off": "关闭",
    "Enable smart ducking": "启用智能压低",
    "Background volume when ducking": "压低时的背景音量",
    "Fade duration": "渐变时长",
    "Trigger apps — sound from these dips the background": "触发应用 — 它们发声时压低背景音量",
    "Safety volume": "安全音量",
    "Protect your ears with per-device limits and night quiet hours.": "按设备设置音量上限与夜间静音时段，保护听力。",
    "Night quiet hours": "夜间静音时段",
    "Start": "开始",
    "End": "结束",
    "Maximum at night": "夜间最大音量",
    "Forget everything": "清空记忆",
    "All remembered per-device settings cleared.": "已清空所有按设备记忆的设置。",
    "Mixero — a tiny, powerful audio mixer.": "Mixero — 小巧而强大的音频混音器。",
    "Global hotkeys that work even when Mixero is hidden.": "即使 Mixero 隐藏时也可使用的全局热键。",
    "Global shortcuts": "全局快捷键",
    "Registered system-wide. Click a key combo to record a new one.": "已在系统范围注册。点击按键组合即可重新录制。",
    "Open Quick Mixer": "打开快速混音器",
    "Show the floating mini mixer anywhere on screen.": "在屏幕任意位置呼出悬浮迷你混音器。",
    "Bring the main Mixero window to the front.": "将 Mixero 主窗口置于前台。",
    "Master volume up": "提高主音量",
    "Raise system volume by 5%.": "将系统音量提高 5%。",
    "Master volume down": "降低主音量",
    "Lower system volume by 5%.": "将系统音量降低 5%。",
    "Toggle master mute": "切换主音量静音",
    "Mute or unmute everything at once.": "一键静音或取消静音全部声音。",
    "Toggle Focus Audio": "切换专注音频",
    "Instantly enter or leave Focus Audio mode.": "快速进入或退出专注音频模式。",
    "Click to cancel": "点击取消",
    "Press keys…": "请按键…",
    "Recording failed. The shortcut may be in use.": "录制失败，该快捷键可能已被占用。",
    "Device unavailable": "设备不可用",
    "No active output devices found": "未找到可用的输出设备",
    "Device Settings": "设备设置",
    "Output device (system default)": "输出设备（系统默认）",
    "Route app": "路由应用",
    "Choose a device…": "选择设备…",
    "Refresh audio": "刷新音频",
    "Add": "添加",
    "No apps running to pick from.": "没有正在运行的应用可供选择。",
    "No output devices found.": "未找到输出设备。",
    "No apps playing audio": "暂无播放音频的应用",
    "They will appear here when they make sound.": "应用发声后会显示在这里。",
    "Audio Mixer": "音频混音器",
    "Fine-grained volume control for every app.": "为每个应用独立调节音量。",
    "Currently Playing": "正在播放",
    "Active apps first": "活跃应用优先",
    "Application Name": "应用名称",
    "Alphabetical order": "按字母排序",
    "Loudest first": "音量从高到低",
    "Recently Active": "最近活跃",
    "Last played first": "最近发声优先",
    "Master volume": "主音量",
    "System master volume": "系统主音量",
    "Output hardware, routing, and safety limits.": "输出硬件、路由与安全音量上限。",
    "App routing": "应用路由",
    "Maximum volume": "最大音量",
    "Set default": "设为默认",
    "Saved sound setups for one-click switching.": "保存常用音量组合，一键切换。",
    "No profiles yet": "还没有场景预设",
    "Capture your current mix to create one.": "点击「保存当前混音」即可创建。",
    "Capture current": "保存当前混音",
    "Apply": "应用",
    "Edit": "编辑",
    "Delete": "删除",
    "New profile": "新建预设",
    "Profile name": "预设名称",
    "Delete profile": "删除预设",
    "Edit profile": "编辑预设",
    "No apps to save": "没有可保存的应用",
    "Master volume included": "包含主音量",
    "Make Mixero react to apps and devices automatically.": "让 Mixero 在应用启动或设备连接时自动执行操作。",
    "Create a rule to automate your audio setup.": "创建规则，让音量设置自动切换。",
    "New rule": "新建规则",
    "e.g. Spotify, Discord, Valorant": "例如 Spotify、Discord、Valorant",
    "e.g. Headphones, Speaker name": "例如 耳机、音箱名称",
    "Add action": "添加动作",
    "Toggle rule": "启用/停用规则",
    "Edit rule": "编辑规则",
    "Delete rule": "删除规则",
    "Version 1.0.0 · Opens the Quick Mixer with": "版本 1.0.0 · 使用",
    "· Closes to the tray.": "打开快速混音器 · 关闭时最小化到托盘。",
    "Volume → {pct}%": "音量 → {pct}%",
    "Output → {name}": "输出 → {name}",
    "Profile → {name}": "场景 → {name}",
  },
};

function detectInitial(): Language {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "en" || saved === "zh-CN") return saved;
  } catch {
    // ignore storage failures
  }
  const nav = typeof navigator !== "undefined" ? navigator.language : "";
  return nav.toLowerCase().startsWith("zh") ? "zh-CN" : "en";
}

export function resolveLanguage(lang: Language, key: string): string {
  if (lang === "en") return key;
  return dict[lang][key] ?? key;
}

let current: Language = detectInitial();
const listeners = new Set<(lang: Language) => void>();

export function getLanguage(): Language {
  return current;
}

export function setLanguage(lang: Language) {
  current = lang;
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // ignore storage failures
  }
  document.documentElement.lang = lang === "zh-CN" ? "zh-CN" : "en";
  listeners.forEach((fn) => fn(lang));
}

export function subscribeLanguage(fn: (lang: Language) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function t(key: string): string {
  return resolveLanguage(current, key);
}

export function tf(template: string, vars: Record<string, string | number>): string {
  let out = resolveLanguage(current, template);
  for (const [k, v] of Object.entries(vars)) {
    out = out.replace(new RegExp(`\\{${k}\\}`, "g"), String(v));
  }
  return out;
}
