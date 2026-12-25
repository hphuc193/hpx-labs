"""
Offline OCR with the engine built into Windows 10/11 (Windows.Media.Ocr).

No model download and nothing leaves the machine. Available languages are the
ones installed in Windows Settings > Time & language > Language.
"""
import json
import os
import subprocess
import tempfile
from typing import Any, Dict, List, Optional

from services.common import ensure_parent, need_file, parse_pages, result

_PS = r"""
param([string]$Job, [string]$Out)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
$null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics, ContentType = WindowsRuntime]
$null = [Windows.Globalization.Language, Windows.Foundation, ContentType = WindowsRuntime]
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
function Wait-Op($op, $type) { $t = $asTask.MakeGenericMethod($type).Invoke($null, @($op)); $null = $t.Wait(-1); $t.Result }
$req = Get-Content -LiteralPath $Job -Raw -Encoding UTF8 | ConvertFrom-Json
$langs = @([Windows.Media.Ocr.OcrEngine]::AvailableRecognizerLanguages | ForEach-Object { @{ tag = $_.LanguageTag; name = $_.DisplayName } })
$res = @{ languages = $langs; max = [Windows.Media.Ocr.OcrEngine]::MaxImageDimension; pages = @() }
if ($req.images.Count -gt 0) {
  $engine = $null
  if ($req.language) { $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage([Windows.Globalization.Language]::new($req.language)) }
  if (-not $engine) { $engine = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages() }
  if (-not $engine) { throw 'NO_LANGUAGE' }
  $res.used = $engine.RecognizerLanguage.LanguageTag
  foreach ($p in $req.images) {
    $file = Wait-Op ([Windows.Storage.StorageFile]::GetFileFromPathAsync($p)) ([Windows.Storage.StorageFile])
    $stream = Wait-Op ($file.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
    $dec = Wait-Op ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
    $bmp = Wait-Op ($dec.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
    $r = Wait-Op ($engine.RecognizeAsync($bmp)) ([Windows.Media.Ocr.OcrResult])
    $lines = @($r.Lines | ForEach-Object { ,@($_.Words | ForEach-Object { ,@($_.Text, $_.BoundingRect.X, $_.BoundingRect.Y, $_.BoundingRect.Width, $_.BoundingRect.Height) }) })
    $res.pages += ,@{ lines = $lines }
    $stream.Dispose()
  }
}
[System.IO.File]::WriteAllText($Out, ($res | ConvertTo-Json -Depth 8 -Compress), [System.Text.UTF8Encoding]::new($false))
"""


def _run(images: List[str], language: str = "") -> Dict[str, Any]:
    if os.name != "nt":
        raise RuntimeError("OCR cần Windows 10 hoặc 11.")
    with tempfile.TemporaryDirectory(prefix="hpx_ocr_") as work:
        ps, job, out = (os.path.join(work, n) for n in ("ocr.ps1", "job.json", "out.json"))
        with open(ps, "w", encoding="utf-8-sig") as f:
            f.write(_PS)
        with open(job, "w", encoding="utf-8") as f:
            json.dump({"images": [os.path.abspath(p) for p in images], "language": language}, f, ensure_ascii=False)
        exe = os.path.join(os.environ.get("WINDIR", "C:\\Windows"), "System32", "WindowsPowerShell", "v1.0", "powershell.exe")
        proc = subprocess.run([exe, "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", ps, "-Job", job, "-Out", out],
                              stdout=subprocess.PIPE, stderr=subprocess.PIPE, stdin=subprocess.DEVNULL, creationflags=0x08000000)
        if not os.path.isfile(out):
            err = proc.stderr.decode("utf-8", "replace")
            if "NO_LANGUAGE" in err:
                raise RuntimeError("Windows chưa có gói nhận dạng chữ. Vào Settings > Time & language > Language để thêm ngôn ngữ kèm OCR.")
            raise RuntimeError(f"OCR của Windows gặp lỗi: {err.strip()[-300:]}")
        with open(out, encoding="utf-8") as f:
            return json.load(f)


def languages() -> Dict[str, Any]:
    r = _run([])
    langs = r.get("languages") or []
    return {"languages": langs if isinstance(langs, list) else [langs]}


def _join(words: List[list]) -> str:
    return " ".join(str(w[0]) for w in words)


def _page_text(page: Dict[str, Any]) -> str:
    """Join lines, starting a new paragraph where the vertical gap is large."""
    out: List[str] = []
    prev = None
    for ln in page.get("lines") or []:
        if not ln:
            continue
        top, h = min(w[2] for w in ln), max(w[4] for w in ln)
        if prev is not None and top - prev > h * 1.1:
            out.append("")
        out.append(_join(ln))
        prev = top + h
    return "\n".join(out)


def _prepare(im, path: str, limit: int = 4000) -> float:
    """Upscale small scans (the engine likes ~300 DPI text) and return the applied scale."""
    im = im.convert("RGB")
    scale = min(limit / max(im.size), 2.0 if max(im.size) < 1600 else 1.0)
    if abs(scale - 1) > 0.01:
        im = im.resize((max(40, round(im.width * scale)), max(40, round(im.height * scale))))
    im.save(path)
    return scale


def _check_language(language: str, used: Optional[str]) -> Optional[str]:
    if language and used and used.split("-")[0].lower() != language.split("-")[0].lower():
        return f"Windows chưa có gói OCR cho '{language}', đã dùng '{used}'. Thêm ngôn ngữ trong Settings > Time & language."
    return None


def image_ocr(input_paths: List[str], output_path: str, language: str = "vi", fmt: str = "txt", progress=None) -> Dict[str, Any]:
    from PIL import Image, ImageOps
    if not input_paths:
        raise ValueError("Hãy chọn ít nhất một ảnh.")
    ensure_parent(output_path)
    with tempfile.TemporaryDirectory(prefix="hpx_ocr_") as work:
        imgs = []
        for i, p in enumerate(input_paths):
            need_file(p)
            with Image.open(p) as im:
                tmp = os.path.join(work, f"{i}.png")
                _prepare(ImageOps.exif_transpose(im), tmp)
                imgs.append(tmp)
        if progress:
            progress(30, "Đang nhận dạng chữ...")
        r = _run(imgs, language)
    texts = [_page_text(p) for p in r["pages"]]
    full = "\n\n".join(t for t in texts if t)
    if not full.strip():
        raise ValueError("Không nhận dạng được chữ nào trong ảnh.")
    if fmt == "docx":
        import docx
        d = docx.Document()
        for i, t in enumerate(texts):
            if i:
                d.add_page_break()
            for ln in t.split("\n"):
                d.add_paragraph(ln)
        d.save(output_path)
    else:
        with open(output_path, "w", encoding="utf-8") as f:
            f.write(full + "\n")
    return result(output_path, input_paths, text=full[:20000], message=_check_language(language, r.get("used")))


def pdf_ocr(input_path: str, output_path: str, language: str = "vi", fmt: str = "pdf", pages: Optional[str] = None, dpi: int = 200, progress=None) -> Dict[str, Any]:
    """fmt=pdf keeps the look and adds an invisible, searchable text layer."""
    import fitz
    from PIL import Image
    from services.pdf_processing.pdf_ops import _find_unicode_fontfile, _subset_fonts_safe
    from services.pdf_processing.pdf_extra import _open
    ensure_parent(output_path)
    doc = _open(input_path)
    note = None
    found = 0
    texts: List[str] = []
    fontfile = _find_unicode_fontfile()
    font = fitz.Font(fontfile=fontfile) if fontfile else fitz.Font("helv")
    try:
        wanted = parse_pages(pages, len(doc))
        for start in range(0, len(wanted), 8):  # small batches: visible progress, little disk
            batch = wanted[start:start + 8]
            if progress:
                progress(int(start * 95 / len(wanted)), f"Trang {start + 1}/{len(wanted)}")
            with tempfile.TemporaryDirectory(prefix="hpx_ocr_") as work:
                imgs, scales = [], []
                for n in batch:
                    pix = doc[n - 1].get_pixmap(dpi=dpi, alpha=False)
                    im = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
                    tmp = os.path.join(work, f"{n}.png")
                    scales.append(_prepare(im, tmp))
                    imgs.append(tmp)
                r = _run(imgs, language)
            note = note or _check_language(language, r.get("used"))
            for n, sc, pg in zip(batch, scales, r["pages"]):
                page = doc[n - 1]
                texts.append(_page_text(pg))
                if fmt != "pdf" or page.get_text("text").strip():
                    continue
                k = 72 / dpi / sc
                tw = fitz.TextWriter(page.rect)
                for ln in pg.get("lines") or []:
                    for w, x, y, ww, wh in ln:
                        size = max(3.0, wh * k * 1.05)
                        length = font.text_length(str(w) + " ", fontsize=size)
                        size = max(2.0, size * min(1.6, (ww * k) / length)) if length else size
                        try:
                            tw.append(fitz.Point(x * k, (y + wh * 0.8) * k), str(w) + " ", font=font, fontsize=size)
                            found += 1
                        except Exception:
                            pass
                if page.rotation:
                    tw.write_text(page, render_mode=3, morph=(fitz.Point(0, 0), page.derotation_matrix))
                else:
                    tw.write_text(page, render_mode=3)
        full = "\n\n".join(t for t in texts if t.strip())
        if not full.strip():
            raise ValueError("Không nhận dạng được chữ nào trong PDF.")
        if fmt == "pdf":
            if not found:
                note = "PDF này đã có sẵn lớp chữ nên được giữ nguyên."
            _subset_fonts_safe(doc)
            doc.save(output_path, garbage=3, deflate=True)
        elif fmt == "docx":
            import docx
            d = docx.Document()
            for i, t in enumerate(texts):
                if i:
                    d.add_page_break()
                for ln in t.split("\n"):
                    d.add_paragraph(ln)
            d.save(output_path)
        else:
            with open(output_path, "w", encoding="utf-8") as f:
                f.write(full + "\n")
    finally:
        doc.close()
    return result(output_path, [input_path], page_count=len(wanted), text=full[:20000], message=note)
