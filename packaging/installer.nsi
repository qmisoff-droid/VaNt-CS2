Target amd64-unicode
Unicode true
RequestExecutionLevel user
Name "VANT 1.0.0-RC1"
OutFile "VANT-1.0.0-RC1-Setup-x64.exe"
InstallDir "$LOCALAPPDATA\Programs\VANT"
Icon "icon.ico"
UninstallIcon "icon.ico"
SetCompressor /SOLID lzma
VIProductVersion "1.0.0.1"
VIAddVersionKey "ProductName" "VANT"
VIAddVersionKey "FileDescription" "VANT Windows x64 Installer"
VIAddVersionKey "FileVersion" "1.0.0-RC1"
VIAddVersionKey "LegalCopyright" "VANT"
!include "x64.nsh"
!include "LogicLib.nsh"
!include "MUI2.nsh"
!define MUI_ABORTWARNING
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Russian"
!insertmacro MUI_LANGUAGE "English"
!define key "Software\Microsoft\Windows\CurrentVersion\Uninstall\VANT"
Function .onInit
  ${IfNot} ${RunningX64}
    MessageBox MB_OK "VANT requires Windows x64."
    Abort
  ${EndIf}
  SetRegView 32
  ReadRegStr $0 HKLM "SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}" "pv"
  StrCmp $0 "" 0 check
  ReadRegStr $0 HKCU "SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}" "pv"
  check:
  StrCmp $0 "" missing
  StrCmp $0 "0.0.0.0" missing done
  missing:
  MessageBox MB_YESNO "Microsoft Edge WebView2 Runtime required. Open Microsoft download page?" IDNO stop
  ExecShell "open" "https://developer.microsoft.com/microsoft-edge/webview2/"
  stop:
  Abort
  done:
FunctionEnd
Section
  SetOutPath "$INSTDIR"
  File "WebView2Loader.dll"
  File "VANT.exe"
  File "NOTICE.txt"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$DESKTOP\VANT.lnk" "$INSTDIR\VANT.exe"
  CreateShortcut "$SMPROGRAMS\VANT.lnk" "$INSTDIR\VANT.exe"
  WriteRegStr HKCU "${key}" "DisplayName" "VANT"
  WriteRegStr HKCU "${key}" "DisplayVersion" "1.0.0-RC1"
  WriteRegStr HKCU "${key}" "DisplayIcon" "$INSTDIR\VANT.exe"
  WriteRegStr HKCU "${key}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
SectionEnd
Section "Uninstall"
  Delete "$DESKTOP\VANT.lnk"
  Delete "$DESKTOP\VANT Flash Launch.lnk"
  Delete "$SMPROGRAMS\VANT.lnk"
  Delete "$SMSTARTUP\VANT.lnk"
  Delete "$INSTDIR\VANT.exe"
  Delete "$INSTDIR\WebView2Loader.dll"
  Delete "$INSTDIR\NOTICE.txt"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "${key}"
SectionEnd
