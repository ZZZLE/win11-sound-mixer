Unicode true
ManifestDPIAware true
ManifestDPIAwareness PerMonitorV2
SetCompressor /SOLID lzma

Name "Mixero 安装"
OutFile "{{OUT_FILE}}"
InstallDir "$TEMP"
RequestExecutionLevel user
SilentInstall silent
AutoCloseWindow true
Icon "{{ICON}}"

VIProductVersion "{{VERSION}}.0"
VIAddVersionKey "ProductName" "Mixero"
VIAddVersionKey "FileDescription" "Mixero 安装程序"
VIAddVersionKey "FileVersion" "{{VERSION}}"
VIAddVersionKey "ProductVersion" "{{VERSION}}"
VIAddVersionKey "CompanyName" "Mixero"
VIAddVersionKey "LegalCopyright" "Mixero"

Section "Install"
  InitPluginsDir
  SetOutPath "$PLUGINSDIR"
  ; Keep the file name different from mixero.exe so the inner installer only
  ; closes the running Mixero application, never this installer UI.
  File "/oname=mixero-installer.exe" "{{APP_EXE}}"
  File "/oname=mixero-inner-setup.exe" "{{INNER_EXE}}"
  ExecWait '"$PLUGINSDIR\mixero-installer.exe" --installer --inner "$PLUGINSDIR\mixero-inner-setup.exe"'
SectionEnd
