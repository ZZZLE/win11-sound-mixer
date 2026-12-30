> [!IMPORTANT]
> ## 📌 复刻修改说明（置顶）
>
> 本项目是基于开源项目 [**sajjadmrx/win11-sound-mixer**](https://github.com/sajjadmrx/win11-sound-mixer) 的**复刻 / 修改版**，由 [**ZZZLE**](https://github.com/ZZZLE) 维护，仓库地址为 [ZZZLE/win11-sound-mixer](https://github.com/ZZZLE/win11-sound-mixer)。
>
> 本项目并非从零原创，原项目版权归原作者所有，遵循原项目的 MIT 许可；本仓库仅在此基础上进行本地化、体验修复与功能增强，**非官方版本**。感谢原作者 [Sajjad](https://github.com/sajjadmrx) 的开源贡献。
>
> ### 本复刻版主要修改内容
>
> - **简体中文本地化**：补全界面、分类、设置说明、预设、规则、快捷键、右键菜单与提示文本的中文翻译，并保留中英文切换能力。
> - **配置持久化与迁移**：配置改存到 `%APPDATA%\Mixero`，首次启动自动从旧目录迁移；增加 `config.backup.json` 备份、损坏配置存档与原子写入，减少重装/卸载导致配置丢失；启动时同步开机自启状态；开机自启使用静默启动，仅驻留托盘。
> - **迷你面板增强**：窗口高度自适应内容、置顶状态切换、快捷切换输出设备、排序跟随主界面、自定义拖拽标题栏、迷你悬浮提示与更顺滑的交互样式。
> - **混音器体验优化**：音量条音频律动与峰值显示、滚轮调节音量、排除应用管理（右键菜单 + 设置页）、应用退出后自动清理残留音频会话（包括游戏等进程对象未释放的情况）。
> - **排序功能升级**：修复“正在播放”排序，让正在发声的应用真正置顶；新增升序/降序切换；新增“自定义”排序，支持在列表/网格中拖动条目排序并持久化保存，迷你面板同步生效；搜索同时匹配可执行文件名。
> - **应用名称识别优化**：内置常见软件的中文名称（如 ZenlessZoneZero → 绝区零、GameViewer → UU远程、原神、微信、QQ、网易云音乐等）；对其他应用优先读取 exe 版本信息（FileDescription/ProductName），再尝试窗口标题，受保护进程还可从音频会话标识提取 exe 名称。
> - **界面与交互修复**：使用自定义应用右键菜单替代原生菜单、适配浅色/深色主题、优化快速切换按钮悬停效果并补齐汉化提示。
> - **设备与路由**：当前播放设备与 Windows 系统默认播放设备分离；切换当前播放设备会自动把所有应用及新音频会话路由到该设备，设备页“设为默认”仅修改系统默认设备。
> - **迷你面板设备选择**：新增独立浮动设备选择弹窗，支持选择当前播放设备、逐应用路由以及跳转设备设置；再次点击同一入口即可关闭。
> - **安装器与窗口外观**：新增带安装/升级界面的自定义安装器；主窗口、迷你面板、托盘菜单和设备弹窗使用自绘圆角与轻量阴影。
>
> ---

<div align="center">

# 🎚️ Mixero
### 为 Windows 11 打造的现代音频混音器

**独立控制每个应用的音量，将音乐发送到扬声器、游戏发送到耳机，一键切换整套声音配置。**

<br />

<p align="center">
  <img src=".github/assets/slide-1-mixer.png" alt="Mixero 混音器界面" width="85%" style="border-radius: 16px;" />
</p>

[![Release](https://img.shields.io/github/v/release/ZZZLE/win11-sound-mixer?style=for-the-badge&color=818cf8)](https://github.com/ZZZLE/win11-sound-mixer/releases)
[![Platform](https://img.shields.io/badge/Platform-Windows%2011%20%2F%2010-0078D4?style=for-the-badge&logo=windows)](https://github.com/ZZZLE/win11-sound-mixer)
[![License](https://img.shields.io/badge/License-MIT-emerald?style=for-the-badge)](https://opensource.org/licenses/MIT)

<br />

[**⬇️ 下载最新安装包**](https://github.com/ZZZLE/win11-sound-mixer/releases/latest) • [**反馈问题**](https://github.com/ZZZLE/win11-sound-mixer/issues) • [**请求新功能**](https://github.com/ZZZLE/win11-sound-mixer/issues)

</div>

---

## ✨ 为什么选择 Mixero？

Windows 自带的音量混音器藏在层层设置里，操作繁琐，而且不会记住每个应用应该从哪里发声。**Mixero** 把一套现代、流畅、快速的音频控制中心直接带到你的桌面。

---

## 🚀 核心功能

### 1. 🎛️ 逐应用音量与主音量控制
无需影响整台电脑，即可单独调节每个应用的音量（例如 Chrome、Spotify、Discord 或游戏）。实时音频律动让你一眼看出哪个应用正在发声。

<br />

---

### 2. 🔀 将任意应用路由到任意音频设备
想让 Spotify 在桌面扬声器播放，而游戏和语音聊天固定走耳机？在 Mixero 中，只需几步即可为任意应用切换输出设备。

<p align="center">
  <img src=".github/assets/slide-2-routing.png" alt="音频路由" width="85%" style="border-radius: 16px;" />
</p>

---

### 3. 🎯 一键切换音频场景预设
为一天中的不同场景创建自定义预设：**专注模式**（降低背景音，只保留关键声音）、**游戏模式**（增强语音和游戏音量）或**深夜聆听**，一键即可切换。

<p align="center">
  <img src=".github/assets/slide-3-profiles.png" alt="音频场景预设" width="85%" style="border-radius: 16px;" />
</p>

---

### 4. ⚡ 智能自动化规则与触发器
让 Mixero 自动完成操作，例如：
- *当 Discord 启动时 → 自动启用游戏模式。*
- *当耳机插入时 → 切换主输出设备。*

<p align="center">
  <img src=".github/assets/slide-4-rules.png" alt="自动化规则" width="85%" style="border-radius: 16px;" />
</p>

---

### 5. 🛡️ 听力保护与智能闪避
- **智能闪避（Ducking）**：当 Discord 或会议中有人说话时，自动降低背景音乐音量。
- **每设备音量上限**：插入高灵敏度入耳式耳机时，避免音量突然过大损伤听力。
- **夜间模式**：在夜间安静时段自动限制最大音量。

<p align="center">
  <img src=".github/assets/slide-5-settings.png" alt="设置与听力保护" width="85%" style="border-radius: 16px;" />
</p>

---

## ⌨️ 全局快捷键

即使在全屏游戏中，也能随时控制声音：

| 快捷键 | 功能 |
| :--- | :--- |
| `Ctrl + Alt + M` | 切换紧凑的**迷你模式**悬浮面板 |
| `Ctrl + Alt + Up` | 主音量增加 5% |
| `Ctrl + Alt + Down` | 主音量降低 5% |
| `Ctrl + Alt + U` | 快速静音 / 取消静音 |
| `Ctrl + Alt + F` | 切换专注音频场景 |

*（所有快捷键均可在“设置”中自定义）*

---

## 📥 安装与使用

1. 打开 [**Releases 页面**](https://github.com/ZZZLE/win11-sound-mixer/releases/latest)。
2. 下载 `Mixero_<版本号>_x64-setup.exe` 安装包。
3. 运行安装程序并启动 **Mixero**。
4. *（可选）* 在“设置”中开启 **“开机启动”**，让 Mixero 常驻系统托盘，随时可用。

> 安装程序会自动检测本机已安装的 Mixero 版本和安装目录。升级时会自动关闭正在运行的 Mixero，安装完成后可选择创建桌面快捷方式并直接启动。

---

## 📝 更新日志

完整版本记录与各版本主要变更请查看 [CHANGELOG.md](CHANGELOG.md)。

---

## 🛠️ 技术细节与架构（开发者）

Mixero 使用高性能 **Rust** 后端与 **React 19 + TypeScript + Tailwind CSS** 前端，通过 **Tauri v2** 构建。

- **WASAPI COM 集成**：使用 `IAudioSessionManager2`、`ISimpleAudioVolume` 和 `IAudioMeterInformation` 原生捕获低延迟音频会话。
- **PolicyConfig 路由**：通过 `IPolicyConfig` / `IAudioPolicyConfigFactory` 等 COM 接口，按进程重新路由音频输出，无需虚拟声卡或内核驱动。
- **线程安全与状态同步**：后端通过 mpsc 通道同步状态，并使用 GUID 上下文标记避免音频反馈事件循环；配置采用临时文件替换与备份机制保证可靠性。

```bash
# 克隆仓库
git clone https://github.com/ZZZLE/win11-sound-mixer.git
cd win11-sound-mixer

# 安装前端依赖
npm install

# 启动开发环境（前端 + Rust 后端）
npm run tauri dev

# 构建生产版本
npm run tauri build

# 构建自定义安装包（含安装 / 升级界面，推荐）
npm run installer

# 仅构建标准 Tauri NSIS 内层安装包
npx tauri build --bundles nsis
```

自定义安装包输出到 `src-tauri/target/release/bundle/nsis/Mixero_<version>_x64-setup.exe`。它由 `scripts/build-installer.mjs` 生成：先用 Tauri 构建标准 NSIS 安装包，再用外层静默 NSIS 包装器嵌入安装器界面和内部安装包。

---

<div align="center">
  基于 <a href="https://github.com/sajjadmrx">Sajjad</a> 的原创项目复刻修改 • 由 <a href="https://github.com/ZZZLE">ZZZLE</a> 维护 • 遵循 MIT 许可
</div>
