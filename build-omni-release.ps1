$ErrorActionPreference = "Stop"

$RootDir   = $PSScriptRoot
$JarvisDir = Join-Path $RootDir "Jarvis"
$VoiceOut  = Join-Path $RootDir "jarvis-voice-cpp\out\build\x64-Release"
$TauriDir  = Join-Path $RootDir "omni-desktop"
$ResDir    = Join-Path $TauriDir "src-tauri\resources"

Write-Host "=== 1. Building Jarvis Fat JAR (mvnw clean package -DskipTests) ==="
Push-Location $JarvisDir
try {
    & .\mvnw.cmd clean package -DskipTests
    if ($LASTEXITCODE -ne 0) { throw "Maven clean package failed with exit code $LASTEXITCODE" }
} finally {
    Pop-Location
}

$FatJar = Join-Path $JarvisDir "target\Jarvis-0.0.1-SNAPSHOT.jar"
if (-not (Test-Path $FatJar)) { throw "Fat JAR not found at $FatJar" }

Write-Host "`n=== 2. Preparing omni-desktop/src-tauri/resources ==="
if (Test-Path $ResDir) { Remove-Item $ResDir -Recurse -Force }
New-Item -ItemType Directory -Path $ResDir | Out-Null

Copy-Item $FatJar (Join-Path $ResDir "jarvis-core.jar") -Force
$NirCmd = Join-Path $JarvisDir "nircmd.exe"
if (Test-Path $NirCmd) {
    Copy-Item $NirCmd (Join-Path $ResDir "nircmd.exe") -Force
}

Write-Host "`n=== 3. Generating custom omni-jre via jlink ==="
$JlinkExe = $null
$JlinkCmd = Get-Command jlink -ErrorAction SilentlyContinue
if ($JlinkCmd) {
    $JlinkExe = $JlinkCmd.Source
} elseif ($env:JAVA_HOME -and (Test-Path (Join-Path $env:JAVA_HOME "bin\jlink.exe"))) {
    $JlinkExe = Join-Path $env:JAVA_HOME "bin\jlink.exe"
} else {
    $JlinkExe = Get-ChildItem "C:\Program Files\Java", "$env:USERPROFILE\.jdks" -Recurse -Filter "jlink.exe" -ErrorAction SilentlyContinue |
        Select-Object -First 1 -ExpandProperty FullName
}
if (-not $JlinkExe) { throw "jlink.exe not found! Install JDK 17+ or add JDK/bin to PATH." }

$JreOut = Join-Path $ResDir "omni-jre"
$Modules = "java.base,java.logging,java.xml,java.sql,java.naming,java.desktop,java.management,jdk.management,java.net.http,java.instrument,java.security.jgss,jdk.crypto.ec,jdk.unsupported,jdk.zipfs"
& $JlinkExe `
    --add-modules $Modules `
    --strip-debug `
    --no-man-pages `
    --no-header-files `
    --compress=zip-6 `
    --output $JreOut
if ($LASTEXITCODE -ne 0) { throw "jlink failed with exit code $LASTEXITCODE" }

Write-Host "`n=== 4. Copying voice-engine from x64-Release ==="
$VoiceDst = Join-Path $ResDir "voice-engine"
New-Item -ItemType Directory -Path $VoiceDst | Out-Null

foreach ($file in @("jarvis_voice.exe", "piper.dll", "onnxruntime.dll", "onnxruntime_providers_shared.dll", "ggml-base.bin")) {
    $srcFile = Join-Path $VoiceOut $file
    if (-not (Test-Path $srcFile)) { throw "Missing voice runtime file: $srcFile" }
    Copy-Item $srcFile (Join-Path $VoiceDst $file) -Force
}
Copy-Item (Join-Path $VoiceOut "models") (Join-Path $VoiceDst "models") -Recurse -Force
Copy-Item (Join-Path $VoiceOut "espeak-ng-data") (Join-Path $VoiceDst "espeak-ng-data") -Recurse -Force

Write-Host "`n=== 5. Building Tauri NSIS Installer (npm run tauri build) ==="
Push-Location $TauriDir
try {
    & npm.cmd run tauri build
    if ($LASTEXITCODE -ne 0) { throw "Tauri build failed with exit code $LASTEXITCODE" }
} finally {
    Pop-Location
}

$NsisDir = Join-Path $TauriDir "src-tauri\target\release\bundle\nsis"
$SetupExe = Get-ChildItem $NsisDir -Filter "*_x64-setup.exe" | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if (-not $SetupExe) { throw "No setup.exe generated in $NsisDir" }

$SizeMb = [Math]::Round($SetupExe.Length / 1MB, 2)
Write-Host "`nDONE! Release installer ready: $($SetupExe.FullName) ($SizeMb MB)"
