; LoreCraft was called Studymanabu up to 1.10.0. The installer files everything under the product name, so without
; this the old app, its shortcuts and its entry under "Installed apps" would stay beside the new one.
; Only program files go: notes and cards are in %APPDATA%\studycraft, which no part of this touches.
; Rule: the old version is either removed completely or left complete, with its uninstaller and its entry.
!define OLDNAME "Studymanabu"
!define OLDEXE "studymanabu.exe"
!define OLDUNINSTKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\${OLDNAME}"

Var OldDir
Var OldBusy
Var OldName
Var OldIcon
Var OldVersion
Var OldPublisher
Var OldLocation
Var OldUninstall
Var OldBinary
Var OldSize

; $OldDir: the folder the old version was installed to, wherever that is, or "" if there is none.
!macro FindOldVersion
  ReadRegStr $OldDir HKCU "${OLDUNINSTKEY}" "UninstallString"
  ${If} $OldDir != ""
    StrCpy $OldDir $OldDir -1 1 ; without the quotes
    ${GetParent} $OldDir $OldDir
  ${EndIf}
!macroend

; $OldBusy = 1 if the old program is running or cannot be removed. A list of processes can miss it, so ask the file:
; Windows does not open a running program for writing, and does not rename a file that is held against deletion.
!macro CheckOldBusy
  StrCpy $OldBusy 0
  ${If} ${FileExists} "$OldDir\${OLDEXE}"
    ClearErrors
    FileOpen $R2 "$OldDir\${OLDEXE}" a
    ${If} ${Errors}
      StrCpy $OldBusy 1
    ${Else}
      FileClose $R2
      ClearErrors
      Rename "$OldDir\${OLDEXE}" "$OldDir\${OLDEXE}.probe"
      ${If} ${Errors}
        StrCpy $OldBusy 1
      ${Else}
        Rename "$OldDir\${OLDEXE}.probe" "$OldDir\${OLDEXE}"
      ${EndIf}
    ${EndIf}
  ${EndIf}
!macroend

; Before anything is written. An open old app would also take over the start of the new one (same identifier).
; It is never closed from here: it may hold unsaved work.
!macro NSIS_HOOK_PREINSTALL
  !insertmacro FindOldVersion
  ${If} $OldDir != ""
    old_check:
    !insertmacro CheckOldBusy
    ${If} $OldBusy = 1
      StrCpy $R3 0 ; 1 = stop the installation
      ${If} ${Silent}
      ${OrIf} $PassiveMode = 1
        ; Nobody to ask: install beside it and leave it whole. In its own folder that would overwrite its uninstaller.
        ${If} $OldDir == $INSTDIR
          StrCpy $R3 1
        ${EndIf}
      ${Else}
        ${If} $LANGUAGE = 1031
          StrCpy $R4 "${OLDNAME} ist noch geöffnet. Bitte schließe die App und klicke dann auf „Wiederholen“."
        ${Else}
          StrCpy $R4 "${OLDNAME} is still open. Please close the app, then click Retry."
        ${EndIf}
        MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "$R4" IDRETRY old_check
        StrCpy $R3 1
      ${EndIf}
      ${If} $R3 = 1
        SetOutPath $TEMP
        RMDir "$INSTDIR" ; only if it is empty
        SetErrorLevel 2
        Abort
      ${EndIf}
    ${EndIf}
  ${EndIf}
!macroend

!macro ForgetOldVersion
  Delete "$SMPROGRAMS\${OLDNAME}.lnk"
  Delete "$DESKTOP\${OLDNAME}.lnk"
  DeleteRegKey HKCU "${OLDUNINSTKEY}"
  DeleteRegKey HKCU "Software\${OLDNAME}\${OLDNAME}"
  DeleteRegKey /ifempty HKCU "Software\${OLDNAME}"
!macroend

!macro KeepFile from name
  ${If} ${FileExists} "${from}"
    CopyFiles /SILENT "${from}" "$PLUGINSDIR\${name}"
  ${EndIf}
!macroend

!macro PutBack name to
  ${IfNot} ${FileExists} "${to}"
  ${AndIf} ${FileExists} "$PLUGINSDIR\${name}"
    CopyFiles /SILENT "$PLUGINSDIR\${name}" "${to}"
  ${EndIf}
!macroend

; The old version's own uninstaller, silent. Without /UPDATE, so shortcuts and entry go. Without /DELETEAPPDATA, so no
; data goes. _?= makes it run here and now, and then it cannot remove itself.
; It drops its entry even if a file stays behind, so keep what is needed to put the old version back together.
!macro RunOldUninstaller
  InitPluginsDir
  !insertmacro KeepFile "$SMPROGRAMS\${OLDNAME}.lnk" "old-start.lnk"
  !insertmacro KeepFile "$DESKTOP\${OLDNAME}.lnk" "old-desktop.lnk"
  !insertmacro KeepFile "$OldDir\WebView2Loader.dll" "old-loader.dll"
  ReadRegStr $OldName HKCU "${OLDUNINSTKEY}" "DisplayName"
  ReadRegStr $OldIcon HKCU "${OLDUNINSTKEY}" "DisplayIcon"
  ReadRegStr $OldVersion HKCU "${OLDUNINSTKEY}" "DisplayVersion"
  ReadRegStr $OldPublisher HKCU "${OLDUNINSTKEY}" "Publisher"
  ReadRegStr $OldLocation HKCU "${OLDUNINSTKEY}" "InstallLocation"
  ReadRegStr $OldUninstall HKCU "${OLDUNINSTKEY}" "UninstallString"
  ReadRegStr $OldBinary HKCU "${OLDUNINSTKEY}" "MainBinaryName"
  ReadRegDWORD $OldSize HKCU "${OLDUNINSTKEY}" "EstimatedSize"

  ClearErrors
  ExecWait '"$OldDir\uninstall.exe" /S _?=$OldDir' $R1
  ${If} ${Errors}
    StrCpy $R1 1
  ${EndIf}

  ${If} $R1 = 0
  ${AndIfNot} ${FileExists} "$OldDir\${OLDEXE}"
    Delete "$OldDir\uninstall.exe"
    RMDir "$OldDir"
    !insertmacro ForgetOldVersion
  ${Else}
    WriteRegStr HKCU "${OLDUNINSTKEY}" "DisplayName" "$OldName"
    WriteRegStr HKCU "${OLDUNINSTKEY}" "DisplayIcon" "$OldIcon"
    WriteRegStr HKCU "${OLDUNINSTKEY}" "DisplayVersion" "$OldVersion"
    WriteRegStr HKCU "${OLDUNINSTKEY}" "Publisher" "$OldPublisher"
    WriteRegStr HKCU "${OLDUNINSTKEY}" "InstallLocation" "$OldLocation"
    WriteRegStr HKCU "${OLDUNINSTKEY}" "UninstallString" "$OldUninstall"
    WriteRegStr HKCU "${OLDUNINSTKEY}" "MainBinaryName" "$OldBinary"
    WriteRegDWORD HKCU "${OLDUNINSTKEY}" "NoModify" 1
    WriteRegDWORD HKCU "${OLDUNINSTKEY}" "NoRepair" 1
    WriteRegDWORD HKCU "${OLDUNINSTKEY}" "EstimatedSize" "$OldSize"
    ${If} ${FileExists} "$OldDir\${OLDEXE}"
      !insertmacro PutBack "old-loader.dll" "$OldDir\WebView2Loader.dll"
      !insertmacro PutBack "old-start.lnk" "$SMPROGRAMS\${OLDNAME}.lnk"
      !insertmacro PutBack "old-desktop.lnk" "$DESKTOP\${OLDNAME}.lnk"
    ${EndIf}
  ${EndIf}
!macroend

; Only now, with the new version in place. Asked again: the old app may have been started in the meantime.
!macro NSIS_HOOK_POSTINSTALL
  !insertmacro FindOldVersion
  StrCpy $OldBusy 1
  ${If} $OldDir != ""
    !insertmacro CheckOldBusy
  ${EndIf}
  ${If} $OldBusy = 0
    ${If} $OldDir != $INSTDIR
    ${AndIf} ${FileExists} "$OldDir\uninstall.exe"
      !insertmacro RunOldUninstaller
    ${Else}
      ; The same folder was chosen again (its uninstaller is now the new one), or the old uninstaller is gone.
      Delete "$OldDir\${OLDEXE}"
      ${IfNot} ${FileExists} "$OldDir\${OLDEXE}"
        ${If} $OldDir != $INSTDIR
          Delete "$OldDir\WebView2Loader.dll"
          RMDir "$OldDir"
        ${EndIf}
        !insertmacro ForgetOldVersion
      ${EndIf}
    ${EndIf}
  ${EndIf}
!macroend
