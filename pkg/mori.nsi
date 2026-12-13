Unicode True
Name "Mori 音乐"
OutFile "Mori-1.1.exe"
Icon "mori.ico"
RequestExecutionLevel user
SilentInstall silent
CRCCheck on
SetCompressor zlib
SetDatablockOptimize on
ManifestDPIAware true
VIProductVersion "1.1.0.0"
VIAddVersionKey /LANG=1033 "ProductName" "Mori"
VIAddVersionKey /LANG=1033 "CompanyName" "Mori"
VIAddVersionKey /LANG=1033 "LegalCopyright" "Mori 2026"
VIAddVersionKey /LANG=1033 "FileDescription" "Mori Music · Windows x64"
VIAddVersionKey /LANG=1033 "FileVersion" "1.1.0.0"
VIAddVersionKey /LANG=1033 "ProductVersion" "1.1.0.0"
!include "x64.nsh"
!include "FileFunc.nsh"
Section
  ${IfNot} ${RunningX64}
    MessageBox MB_ICONSTOP|MB_OK "Mori 需要 Windows 10 或 Windows 11 的 64 位版本。"
    SetErrorLevel 1
    Quit
  ${EndIf}
  ${GetParameters} $R0
  InitPluginsDir
  ClearErrors
  SetOutPath "$PLUGINSDIR\Mori"
  File /r /x app.asar.unpacked "Mori\*.*"
  IfErrors unpackfailed
  IfFileExists "$APPDATA\Mori\no-samples" nosamples
    SetOutPath "$PLUGINSDIR\Mori\resources\app.asar.unpacked\media"
    File "Mori\resources\app.asar.unpacked\media\*.*"
    IfErrors unpackfailed
    SetOutPath "$PLUGINSDIR\Mori"
  nosamples:
  IfErrors unpackfailed
  ClearErrors
  ExecWait '"$OUTDIR\Mori.exe" -- $R0' $0
  IfErrors launchfailed
  SetErrorLevel $0
  Goto finished
  unpackfailed:
    MessageBox MB_ICONSTOP|MB_OK "无法解压播放器，请检查临时目录是否可写，并至少预留 400 MB 可用空间。"
    SetErrorLevel 2
    Goto finished
  launchfailed:
    MessageBox MB_ICONSTOP|MB_OK "Mori 无法启动。请确认系统为 Windows 10 或 Windows 11 的 64 位版本。"
    SetErrorLevel 3
  finished:
  SetOutPath "$TEMP"
SectionEnd
