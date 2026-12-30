#!/usr/bin/env node
// Builds the custom Mixero installer:
//   1. `tauri build --bundles nsis` produces the standard Tauri NSIS installer
//      (used silently for copying files, uninstaller and registry entries).
//   2. The app's own installer UI (mixero.exe --installer) is wrapped around it
//      by a thin silent NSIS outer installer.

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const packageJson = JSON.parse(
  fs.readFileSync(path.join(root, "package.json"), "utf8"),
);
const version = packageJson.version;
const srcTauri = path.join(root, "src-tauri");
const bundleDir = path.join(srcTauri, "target", "release", "bundle", "nsis");
const tauriOutput = path.join(bundleDir, `Mixero_${version}_x64-setup.exe`);
const payloadDir = path.join(srcTauri, "target", "release", "installer");
const innerPayload = path.join(
  payloadDir,
  `Mixero_${version}_x64-setup-inner.exe`,
);
const finalOutput = path.join(bundleDir, `Mixero_${version}_x64-setup.exe`);
const appExe = path.join(srcTauri, "target", "release", "mixero.exe");
const icon = path.join(srcTauri, "icons", "icon.ico");
const skipBuild = process.argv.includes("--skip-build");

function run(command, args, cwd, label) {
  const result = spawnSync(command, args, { cwd, stdio: "inherit" });
  if (result.error) {
    console.error(`${label} 启动失败：${result.error.message}`);
    process.exit(1);
  }
  if (result.status !== 0) {
    console.error(`${label} 失败（退出码 ${result.status}）`);
    process.exit(1);
  }
}

if (!skipBuild) {
  run(
    process.execPath,
    [
      path.join(root, "node_modules", "@tauri-apps", "cli", "tauri.js"),
      "build",
      "--bundles",
      "nsis",
    ],
    root,
    "Tauri 构建",
  );
}

if (!fs.existsSync(appExe)) {
  console.error(`找不到应用可执行文件：${appExe}`);
  process.exit(1);
}

if (!skipBuild && fs.existsSync(tauriOutput)) {
  fs.mkdirSync(payloadDir, { recursive: true });
  fs.rmSync(innerPayload, { force: true });
  fs.renameSync(tauriOutput, innerPayload);
}
if (!fs.existsSync(innerPayload)) {
  console.error(
    `找不到内层 NSIS 安装包。请先运行 npm run installer，不要使用 --skip-build。`,
  );
  process.exit(1);
}

const localAppData = process.env.LOCALAPPDATA;
const makensisCandidates = [
  localAppData &&
    path.join(localAppData, "tauri", "NSIS", "makensis.exe"),
  localAppData &&
    path.join(localAppData, "tauri", "NSIS", "Bin", "makensis.exe"),
  "makensis.exe",
].filter(Boolean);
const makensis = makensisCandidates.find(
  (candidate) => candidate === "makensis.exe" || fs.existsSync(candidate),
);
if (!makensis) {
  console.error("找不到 makensis.exe，请先执行一次 Tauri NSIS 构建。");
  process.exit(1);
}

const template = fs.readFileSync(
  path.join(root, "scripts", "installer.nsi.tpl"),
  "utf8",
);
const script = template
  .replaceAll("{{VERSION}}", version)
  .replaceAll("{{OUT_FILE}}", finalOutput)
  .replaceAll("{{APP_EXE}}", appExe)
  .replaceAll("{{INNER_EXE}}", innerPayload)
  .replaceAll("{{ICON}}", icon);

fs.mkdirSync(payloadDir, { recursive: true });
const generatedScript = path.join(payloadDir, "mixero-setup.nsi");
// NSIS needs a BOM to reliably decode the Chinese paths in this generated file.
fs.writeFileSync(generatedScript, "\uFEFF" + script, "utf8");
fs.rmSync(finalOutput, { force: true });

run(makensis, [generatedScript], payloadDir, "外层 NSIS 打包");

if (!fs.existsSync(finalOutput)) {
  console.error(`未生成安装包：${finalOutput}`);
  process.exit(1);
}

const sizeMb = (fs.statSync(finalOutput).size / 1024 / 1024).toFixed(2);
console.log(`\n自定义安装包已生成：${finalOutput}`);
console.log(`大小：${sizeMb} MB`);
