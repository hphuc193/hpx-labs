# Build standalone Python worker executable (PyInstaller) and stage FFmpeg binaries
$ErrorActionPreference = "Stop"

$RootDir = Split-Path -Parent $PSScriptRoot
Set-Location $RootDir

Write-Host "==> Staging FFmpeg binaries into build/bin..." -ForegroundColor Cyan
New-Item -ItemType Directory -Force -Path "build/bin" | Out-Null

if (-not (Test-Path "build/bin/ffmpeg.exe") -or -not (Test-Path "build/bin/ffprobe.exe")) {
    $ffCmd = Get-Command ffmpeg -ErrorAction SilentlyContinue
    $fpCmd = Get-Command ffprobe -ErrorAction SilentlyContinue
    if ($ffCmd -and $fpCmd) {
        $ffTarget = (Get-Item $ffCmd.Source).Target
        if (-not $ffTarget) { $ffTarget = $ffCmd.Source }
        $fpTarget = (Get-Item $fpCmd.Source).Target
        if (-not $fpTarget) { $fpTarget = $fpCmd.Source }
        if ($ffTarget -is [array]) { $ffTarget = $ffTarget[0] }
        if ($fpTarget -is [array]) { $fpTarget = $fpTarget[0] }
        Copy-Item $ffTarget "build/bin/ffmpeg.exe" -Force
        Copy-Item $fpTarget "build/bin/ffprobe.exe" -Force
        Write-Host "Copied FFmpeg & FFprobe from local installation." -ForegroundColor Green
    } else {
        Write-Warning "FFmpeg/FFprobe not found in PATH and not in build/bin."
    }
} else {
    Write-Host "build/bin/ffmpeg.exe and ffprobe.exe already staged." -ForegroundColor Green
}

Write-Host "==> Building standalone worker.exe via PyInstaller..." -ForegroundColor Cyan
$WorkDir = Join-Path $env:TEMP "hpx-pyinstaller-work"
$DistTmp = Join-Path $env:TEMP "hpx-worker-dist"
if (Test-Path $WorkDir) { Remove-Item $WorkDir -Recurse -Force }
if (Test-Path $DistTmp) { Remove-Item $DistTmp -Recurse -Force }
if (Test-Path "build/worker") { Remove-Item "build/worker" -Recurse -Force }

python -m PyInstaller `
  --noconfirm `
  --onedir `
  --console `
  --name "worker" `
  --distpath $DistTmp `
  --workpath $WorkDir `
  --specpath $WorkDir `
  --paths "." `
  --exclude-module "torch" `
  --exclude-module "torchvision" `
  --exclude-module "torchaudio" `
  --exclude-module "tensorflow" `
  --exclude-module "pandas" `
  --exclude-module "matplotlib" `
  --exclude-module "pygame" `
  --exclude-module "tkinter" `
  --exclude-module "numba" `
  --exclude-module "pymatting" `
  --exclude-module "llvmlite" `
  --exclude-module "IPython" `
  --exclude-module "jupyter" `
  --exclude-module "pytest" `
  --exclude-module "sympy" `
  --hidden-import "services.image_processing.image_ops" `
  --hidden-import "services.pdf_processing.pdf_ops" `
  --hidden-import "services.media_processing.ffmpeg_ops" `
  --hidden-import "services.media_processing.audio_ops" `
  --hidden-import "services.file_utilities.file_ops" `
  --hidden-import "services.developer_tools.dev_ops" `
  --hidden-import "services.automation.pipeline" `
  --hidden-import "services.system.diagnostics" `
  --hidden-import "services.common" `
  --hidden-import "services.python_worker.extra_actions" `
  --hidden-import "services.office_processing.office_ops" `
  --hidden-import "services.office_processing.pdf_render" `
  --hidden-import "services.pdf_processing.pdf_extra" `
  --hidden-import "services.image_processing.image_extra" `
  --hidden-import "services.image_processing.ocr_ops" `
  --hidden-import "services.media_processing.media_extra" `
  --hidden-import "services.system.preview" `
  --hidden-import "docx" `
  --hidden-import "openpyxl" `
  --hidden-import "pptx" `
  --hidden-import "pdf2docx" `
  --hidden-import "reportlab" `
  --hidden-import "xlrd" `
  --hidden-import "win32com.client" `
  --hidden-import "pythoncom" `
  --hidden-import "pywintypes" `
  --hidden-import "cv2" `
  --hidden-import "numpy" `
  --hidden-import "PIL" `
  --hidden-import "fitz" `
  --hidden-import "pypdf" `
  --hidden-import "cryptography.hazmat.primitives.ciphers.algorithms" `
  --hidden-import "cryptography.hazmat.primitives.padding" `
  --hidden-import "pydub" `
  --hidden-import "speech_recognition" `
  --hidden-import "edge_tts" `
  --hidden-import "gtts" `
  --hidden-import "pyttsx3" `
  --hidden-import "scipy.io.wavfile" `
  --hidden-import "qrcode" `
  --hidden-import "sqlparse" `
  --hidden-import "yaml" `
  --hidden-import "rembg" `
  --hidden-import "onnxruntime" `
  --hidden-import "faster_whisper" `
  --hidden-import "ctranslate2" `
  --hidden-import "tokenizers" `
  --hidden-import "huggingface_hub" `
  --collect-data "docx" `
  --collect-data "pptx" `
  --collect-data "reportlab" `
  --collect-data "rembg" `
  --collect-data "faster_whisper" `
  --collect-data "edge_tts" `
  --collect-binaries "onnxruntime" `
  --collect-binaries "ctranslate2" `
  "services/python_worker/worker.py"

if ($LASTEXITCODE -ne 0) {
    throw "PyInstaller build failed with exit code $LASTEXITCODE"
}

Copy-Item "$DistTmp\worker" "build/worker" -Recurse -Force
Remove-Item $DistTmp -Recurse -Force -ErrorAction SilentlyContinue
Remove-Item $WorkDir -Recurse -Force -ErrorAction SilentlyContinue

# Ensure latest system VC++ runtime DLLs are used instead of older copies from site-packages (prevents 0xc0000005)
foreach ($dll in @("msvcp140.dll", "msvcp140_1.dll", "vcruntime140.dll", "vcruntime140_1.dll")) {
    $sysDll = Join-Path $env:WINDIR "System32\$dll"
    $destDll = Join-Path "build/worker/_internal" $dll
    if ((Test-Path $sysDll) -and (Test-Path "build/worker/_internal")) {
        Copy-Item $sysDll $destDll -Force
    }
}

Write-Host "==> Worker executable ready at build/worker/worker.exe" -ForegroundColor Green
