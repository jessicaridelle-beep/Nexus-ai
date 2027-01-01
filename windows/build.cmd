@echo off
setlocal
cd /d "%~dp0"
set "net=%SystemRoot%\Microsoft.NET\Framework64\v4.0.30319"
set "speech="
for /r "%SystemRoot%\Microsoft.NET\assembly\GAC_MSIL\System.Speech" %%f in (System.Speech.dll) do if exist "%%f" set "speech=%%f"
if not defined speech exit /b 1
"%net%\csc.exe" /nologo /codepage:65001 /target:winexe /optimize+ /out:AXIOM-Windows.exe /reference:System.Windows.Forms.dll,System.Drawing.dll /reference:"%speech%" Axiom.cs Floating.cs || exit /b 1
"%net%\csc.exe" /nologo /codepage:65001 /main:Check /out:Tests.exe /reference:System.Windows.Forms.dll,System.Drawing.dll /reference:"%speech%" Axiom.cs Floating.cs Tests.cs || exit /b 1
Tests.exe || exit /b 1
