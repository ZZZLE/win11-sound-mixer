import { useI18n } from "@/lib/useI18n";
import { t } from "@/lib/i18n";
import React from "react";
import ReactDOM from "react-dom/client";
import "./index.css";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { TooltipProvider } from "@/components/ui/tooltip";
import { App } from "./App";
import { QuickMixer } from "./windows/QuickMixer";
import { TrayMenu } from "./windows/TrayMenu";
import { DevicePopup } from "./windows/DevicePopup";
import { Installer } from "./windows/Installer";
import { api, type InstallerInfo } from "@/lib/ipc";

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: "" };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message || String(error) };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("ErrorBoundary caught error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full flex-col items-center justify-center p-4 text-center text-red-500 bg-background">
          <div className="font-bold text-sm">{t("UI Rendering Error")}</div>
          <div className="text-xs text-muted-foreground mt-2 break-all">{this.state.error}</div>
        </div>
      );
    }
    return this.props.children;
  }
}

function Root() {
  const { t } = useI18n();
  const [hash, setHash] = React.useState(() => window.location.hash);
  const [label] = React.useState<string>(() => {
    try {
      return getCurrentWebviewWindow().label;
    } catch {
      return "";
    }
  });
  const [installerInfo, setInstallerInfo] = React.useState<
    InstallerInfo | null | undefined
  >(undefined);

  React.useEffect(() => {
    let disposed = false;
    void api
      .getInstallerInfo()
      .then((info) => {
        if (!disposed) setInstallerInfo(info);
      })
      .catch(() => {
        if (!disposed) setInstallerInfo(null);
      });

    const onHashChange = () => setHash(window.location.hash);
    window.addEventListener("hashchange", onHashChange);
    // Suppress the native WebView2 context menu (Chinese "返回/刷新/另存为/打印" etc.)
    const onContextMenu = (e: MouseEvent) => e.preventDefault();
    window.addEventListener("contextmenu", onContextMenu);
    return () => {
      disposed = true;
      window.removeEventListener("hashchange", onHashChange);
      window.removeEventListener("contextmenu", onContextMenu);
    };
  }, []);

  // In installer mode only the main window renders; the hidden mini panel,
  // tray menu and device picker load the same HTML, so keep them inert.
  if (installerInfo !== undefined) {
    if (installerInfo) {
      return (
        <ErrorBoundary>
          {label === "main" || label === "" ? (
            <Installer info={installerInfo} />
          ) : null}
        </ErrorBoundary>
      );
    }
  } else {
    return <div className="h-full w-full bg-background" />;
  }

  let content = <App />;
  if (label === "device-popup" || hash.includes("device-popup")) {
    content = <DevicePopup />;
  } else if (label === "quick" || hash.includes("quick")) {
    content = <QuickMixer />;
  } else if (label === "tray" || hash.includes("tray")) {
    content = <TrayMenu />;
  }

  return (
    <ErrorBoundary>
      <TooltipProvider delayDuration={250}>
        <React.Suspense fallback={<div className="p-4 text-white">{t("Loading...")}</div>}>
          {content}
        </React.Suspense>
      </TooltipProvider>
    </ErrorBoundary>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>,
);
