import { useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { api, type InstallerInfo } from "@/lib/ipc";

type Phase = "ready" | "installing" | "complete";

function WindowDot({
  color,
  title,
  onClick,
  disabled,
}: {
  color: string;
  title?: string;
  onClick?: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={title}
      title={title}
      disabled={disabled}
      onClick={onClick}
      className="installer-no-drag h-4 w-4 rounded-full transition-[filter] duration-100 hover:brightness-95 active:brightness-90 disabled:pointer-events-none"
      style={{ backgroundColor: color }}
    />
  );
}

function versionText(info: InstallerInfo) {
  if (info.action === "upgrade") {
    return info.installedVersion
      ? `将从版本 ${info.installedVersion} 升级到 ${info.newVersion}`
      : `将升级到版本 ${info.newVersion}`;
  }
  if (info.action === "reinstall") {
    return `将重新安装版本 ${info.newVersion}`;
  }
  return `将安装版本 ${info.newVersion}`;
}

export function Installer({ info }: { info: InstallerInfo }) {
  const [phase, setPhase] = useState<Phase>(() =>
    info.preview === "complete" ? "complete" : "ready",
  );
  const [createDesktopShortcut, setCreateDesktopShortcut] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const isComplete = phase === "complete";
  const isInstalling = phase === "installing";
  const actionLabel =
    info.action === "install"
      ? "立即安装"
      : info.action === "reinstall"
        ? "重新安装"
        : "立即升级";

  useEffect(() => {
    document.documentElement.classList.remove("dark");
    document.documentElement.style.background = "#ECEFF4";
    document.body.style.background = "#ECEFF4";
    document.title = "Mixero 安装";
    void api.installerShowWindow().catch(() => {});
  }, []);

  const minimize = () => {
    void getCurrentWindow()
      .minimize()
      .catch(() => {});
  };

  const install = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    setPhase("installing");
    try {
      await api.installerRun();
      setPhase("complete");
    } catch (err) {
      setError(String(err));
      setPhase("ready");
    } finally {
      setBusy(false);
    }
  };

  const finish = async (launch: boolean) => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await api.installerFinish(createDesktopShortcut, launch);
    } catch (err) {
      setError(String(err));
      setBusy(false);
    }
  };

  const close = () => {
    if (isInstalling) return;
    if (phase === "complete") {
      void finish(false);
    } else {
      void api.installerExit().catch(() => {});
    }
  };

  return (
    <div className="relative h-screen w-screen select-none overflow-hidden bg-[#ECEFF4] text-[#1B1C22] ring-1 ring-inset ring-black/[0.08]">
      {/* Custom title bar */}
      <div data-tauri-drag-region className="absolute inset-x-0 top-0 z-10 h-9">
        <img
          src="/app-icon.png"
          alt=""
          draggable={false}
          className="pointer-events-none absolute left-[5px] top-[8px] h-[18px] w-[18px] rounded-[4px] object-contain"
        />
        <span className="pointer-events-none absolute left-[39px] top-0 text-[13px] font-medium leading-[36px] tracking-[0.01em]">
          Mixero 安装
        </span>
        <div className="installer-no-drag absolute right-[23px] top-[10px] flex items-center gap-[34px]">
          <WindowDot color="#28C840" title="最小化" onClick={minimize} />
          <WindowDot color="#E5E5E5" disabled />
          <WindowDot
            color="#FF5F57"
            title="关闭"
            onClick={close}
            disabled={isInstalling}
          />
        </div>
      </div>

      {/* App icon */}
      <img
        src="/app-icon.png"
        alt="Mixero"
        draggable={false}
        className="pointer-events-none absolute left-1/2 top-[77px] h-[74px] w-[74px] -translate-x-1/2 rounded-[15px] object-contain"
      />

      {isComplete ? (
        <>
          <div className="absolute left-1/2 top-[171px] -translate-x-1/2 whitespace-nowrap text-[32px] font-semibold leading-none tracking-[0.01em]">
            安装完成
          </div>
          <div className="absolute left-1/2 top-[218px] -translate-x-1/2 whitespace-nowrap text-[15px] leading-[20px] text-[#5B5F6D]">
            Mixero 已安装到本机，可随时从开始菜单打开。
          </div>

          <button
            type="button"
            role="checkbox"
            aria-checked={createDesktopShortcut}
            aria-label="创建桌面快捷方式"
            onClick={() => setCreateDesktopShortcut((value) => !value)}
            className="installer-no-drag absolute left-1/2 top-[264px] flex -translate-x-1/2 items-center gap-[10px] rounded-[4px] text-[16px] leading-[20px] text-[#1B1C22] outline-none focus-visible:ring-2 focus-visible:ring-[#0067C0]/45 focus-visible:ring-offset-2 focus-visible:ring-offset-[#ECEFF4]"
          >
            <span
              className={
                "flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[3px] border transition-colors " +
                (createDesktopShortcut
                  ? "border-[#0067C0] bg-[#0067C0]"
                  : "border-[#A8ABB2] bg-transparent")
              }
            >
              {createDesktopShortcut && (
                <svg viewBox="0 0 16 16" className="h-[13px] w-[13px]" aria-hidden="true">
                  <path
                    d="M3.2 8.4 6.5 11.6 12.8 4.8"
                    fill="none"
                    stroke="white"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
            </span>
            <span>创建桌面快捷方式</span>
          </button>

          <button
            type="button"
            onClick={() => void finish(true)}
            disabled={busy}
            className="installer-no-drag absolute left-1/2 top-[317px] flex h-[50px] w-[220px] -translate-x-1/2 items-center justify-center gap-2 rounded-[8px] bg-[#0067C0] text-[17px] font-medium text-white shadow-[0_1px_2px_rgba(0,0,0,0.10)] transition-colors hover:bg-[#005A9E] active:bg-[#004C8A] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0067C0] disabled:cursor-default disabled:opacity-80"
          >
            启动 Mixero
          </button>

          <button
            type="button"
            onClick={() => void finish(false)}
            disabled={busy}
            className="installer-no-drag absolute left-1/2 top-[381px] -translate-x-1/2 rounded-[4px] text-[15px] leading-[20px] text-[#0067C0] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0067C0] disabled:opacity-60"
          >
            关闭
          </button>
        </>
      ) : (
        <>
          <div className="absolute left-1/2 top-[171px] -translate-x-1/2 whitespace-nowrap text-[42px] font-semibold leading-none tracking-[-0.02em]">
            Mixero
          </div>
          <div className="absolute left-1/2 top-[223px] -translate-x-1/2 whitespace-nowrap text-[15px] leading-[20px] text-[#5B5F6D]">
            为 Windows 11 打造的现代音频混音器
          </div>
          <div className="absolute left-1/2 top-[286px] -translate-x-1/2 whitespace-nowrap text-[14px] leading-[20px] text-[#5B5F6D]">
            {versionText(info)}
          </div>

          <button
            type="button"
            onClick={() => void install()}
            disabled={isInstalling}
            className="installer-no-drag absolute left-1/2 top-[343px] flex h-[50px] w-[220px] -translate-x-1/2 items-center justify-center gap-2 rounded-[8px] bg-[#0067C0] text-[17px] font-medium text-white shadow-[0_1px_2px_rgba(0,0,0,0.10)] transition-colors hover:bg-[#005A9E] active:bg-[#004C8A] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0067C0] disabled:cursor-default disabled:bg-[#005A9E]"
          >
            {isInstalling ? (
              <>
                <span className="h-[16px] w-[16px] animate-spin rounded-full border-2 border-white/35 border-t-white" />
                正在安装…
              </>
            ) : (
              actionLabel
            )}
          </button>

          <div
            className="absolute bottom-[28px] left-[30px] max-w-[565px] truncate text-[13px] leading-[18px] text-[#5B5F6D]"
            title={info.installDir}
          >
            安装位置：{info.installDir}
          </div>
        </>
      )}

      {error && (
        <div
          className="pointer-events-none absolute left-1/2 top-[409px] w-[540px] -translate-x-1/2 text-center text-[12px] leading-[16px] text-[#C42B1C]"
          title={error}
        >
          {error}
        </div>
      )}
    </div>
  );
}
