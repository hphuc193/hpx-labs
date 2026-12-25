"""
Word, Excel, PowerPoint and PDF conversions plus everyday document utilities.

Everything runs locally. Word/Excel/PowerPoint are used through COM when they
are installed (best fidelity); otherwise the built-in renderer is used.
"""
import copy
import csv
import datetime as _dt
import io
import json
import logging
import os
import re
import shutil
import tempfile
import zipfile
from typing import Any, Callable, Dict, List, Optional, Tuple

from services.common import ensure_parent, need_file, parse_pages, result, results, safe_name, unique_path

ProgressFn = Optional[Callable[[int, str], None]]
WORD_EXTS = {".docx", ".docm", ".doc", ".rtf", ".odt"}
SHEET_EXTS = {".xlsx", ".xlsm", ".xls", ".csv", ".tsv"}


def _ext(p: str) -> str:
    return os.path.splitext(p)[1].lower()


def _say(progress: ProgressFn, pct: int, msg: str) -> None:
    if progress:
        progress(pct, msg)


# --------------------------------------------------------------------------
# Microsoft Office automation
# --------------------------------------------------------------------------

_OFFICE = {"word": "Word.Application", "excel": "Excel.Application", "powerpoint": "PowerPoint.Application"}


def office_available(app: str) -> bool:
    if os.name != "nt":
        return False
    try:
        import winreg
        with winreg.OpenKey(winreg.HKEY_CLASSES_ROOT, _OFFICE[app] + "\\CLSID"):
            return True
    except Exception:
        return False


def _office_convert(app: str, src: str, dst: str, fmt: int) -> None:
    """Open `src` read-only in a private Office instance and save as `fmt`. Macros stay disabled."""
    import pythoncom
    import win32com.client
    pythoncom.CoInitialize()
    src, dst = os.path.abspath(src), os.path.abspath(dst)
    office = None
    doc = None
    try:
        office = win32com.client.DispatchEx(_OFFICE[app])
        try:
            office.AutomationSecurity = 3  # msoAutomationSecurityForceDisable
        except Exception:
            pass
        if app == "word":
            office.Visible = False
            office.DisplayAlerts = 0
            doc = office.Documents.Open(src, ConfirmConversions=False, ReadOnly=True, AddToRecentFiles=False, PasswordDocument="\x01")
            if fmt == 17:
                doc.ExportAsFixedFormat(dst, 17)
            else:
                doc.SaveAs2(dst, FileFormat=fmt, AddToRecentFiles=False)
        elif app == "excel":
            office.Visible = False
            office.DisplayAlerts = False
            doc = office.Workbooks.Open(src, UpdateLinks=0, ReadOnly=True, Password="\x01", AddToMru=False)
            if fmt == 0:
                doc.ExportAsFixedFormat(0, dst)
            else:
                doc.SaveAs(dst, FileFormat=fmt)
        else:
            doc = office.Presentations.Open(src, ReadOnly=True, Untitled=False, WithWindow=False)
            doc.SaveAs(dst, fmt)
    finally:
        try:
            if doc is not None:
                if app == "powerpoint":
                    doc.Close()
                else:
                    doc.Close(False)
        except Exception:
            pass
        try:
            # PowerPoint shares one process: never quit it while the user has files open
            if office is not None and not (app == "powerpoint" and office.Presentations.Count > 0):
                office.Quit()
        except Exception:
            pass
        doc = office = None
        pythoncom.CoUninitialize()
    if not os.path.isfile(dst):
        raise RuntimeError("Microsoft Office không tạo được tệp kết quả.")


def _modern_docx(path: str, work: str) -> str:
    """Return a .docx path; legacy formats are upgraded through Word."""
    if _ext(path) in (".docx", ".docm"):
        return path
    if not office_available("word"):
        raise ValueError(f"Tệp {_ext(path)} cần Microsoft Word trên máy. Hãy lưu lại thành .docx rồi thử lại.")
    out = os.path.join(work, "input.docx")
    _office_convert("word", path, out, 16)
    return out


def open_docx(path: str):
    import docx
    try:
        return docx.Document(path)
    except Exception as e:
        raise ValueError(f"Không đọc được tệp Word (có thể bị hỏng hoặc đặt mật khẩu): {e}")


# --------------------------------------------------------------------------
# Spreadsheets
# --------------------------------------------------------------------------

def _sniff_csv(path: str) -> Tuple[str, str]:
    with open(path, "rb") as f:
        raw = f.read(65536)
    if raw.startswith((b"\xff\xfe", b"\xfe\xff")):
        enc = "utf-16"
    else:
        try:
            # A cut multi-byte character at the end of the sample is not an encoding error
            raw[:-4].decode("utf-8") if len(raw) == 65536 else raw.decode("utf-8")
            enc = "utf-8-sig"
        except UnicodeDecodeError:
            enc = "cp1258"
    sample = raw.decode(enc, errors="replace")
    first = "\n".join(sample.splitlines()[:20])
    counts = {d: first.count(d) for d in (",", ";", "\t", "|")}
    delim = max(counts, key=counts.get)
    return enc, delim if counts[delim] else ","


def parse_number(text: str, style: str = "en") -> Any:
    """Turn '1,234.5' (en) or '1.234,5' (vi) into a number. Codes such as 0123 stay text."""
    s = text.strip()
    if not s or not re.fullmatch(r"[-+(]?[\d.,]+\)?%?", s):
        return text
    neg = s.startswith("(") and s.endswith(")")
    pct = s.endswith("%")
    core = s.strip("()%")
    group, dec = (".", ",") if style == "vi" else (",", ".")
    if not re.fullmatch(rf"[-+]?(\d{{1,3}}(\{group}\d{{3}})+|\d+)(\{dec}\d+)?", core):
        return text
    digits = core.lstrip("+-")
    if len(digits) > 1 and digits[0] == "0" and digits[1].isdigit():
        return text
    if len(re.sub(r"\D", "", digits)) > 15:
        return text  # beyond Excel precision: keep account numbers intact
    num = core.replace(group, "").replace(dec, ".")
    val: Any = float(num) if "." in num else int(num)
    if neg:
        val = -val
    return val / 100 if pct else val


def open_workbook(path: str, values: bool = True):
    """Load xlsx/xlsm/xls/csv/tsv as an openpyxl workbook."""
    import openpyxl
    need_file(path)
    ext = _ext(path)
    if ext in (".csv", ".tsv"):
        enc, delim = _sniff_csv(path)
        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = safe_name(os.path.splitext(os.path.basename(path))[0])[:31].replace("[", "(").replace("]", ")")
        with open(path, encoding=enc, errors="replace", newline="") as f:
            for row in csv.reader(f, delimiter="\t" if ext == ".tsv" else delim):
                ws.append([_plain(parse_number(c)) for c in row])
        return wb
    if ext == ".xls":
        import xlrd
        src = xlrd.open_workbook(path)
        wb = openpyxl.Workbook()
        wb.remove(wb.active)
        for sh in src.sheets():
            ws = wb.create_sheet(sh.name[:31])
            for r in range(sh.nrows):
                for c in range(sh.ncols):
                    cell = sh.cell(r, c)
                    v: Any = cell.value
                    if cell.ctype == xlrd.XL_CELL_DATE:
                        try:
                            v = xlrd.xldate_as_datetime(v, src.datemode)
                        except Exception:
                            pass
                    elif cell.ctype == xlrd.XL_CELL_BOOLEAN:
                        v = bool(v)
                    elif cell.ctype == xlrd.XL_CELL_NUMBER and float(v).is_integer():
                        v = int(v)
                    elif cell.ctype in (xlrd.XL_CELL_EMPTY, xlrd.XL_CELL_BLANK, xlrd.XL_CELL_ERROR):
                        continue
                    ws.cell(r + 1, c + 1, _plain(v))
        return wb
    try:
        wb = openpyxl.load_workbook(path, data_only=values)
    except Exception as e:
        raise ValueError(f"Không đọc được bảng tính (có thể bị hỏng hoặc đặt mật khẩu): {e}")
    if values:
        # Files written by scripts have no cached results: show the formula instead of blanks
        try:
            formulas = openpyxl.load_workbook(path)
            for ws in wb.worksheets:
                for row in formulas[ws.title].iter_rows():
                    for cell in row:
                        if cell.data_type == "f" and ws[cell.coordinate].value is None:
                            target = ws[cell.coordinate]
                            target.value = str(getattr(cell.value, "text", cell.value))
                            target.data_type = "s"
        except Exception:
            pass
    return wb


_ILLEGAL = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f]")


def _plain(v: Any) -> Any:
    """Strip control characters openpyxl refuses."""
    return _ILLEGAL.sub("", v) if isinstance(v, str) else v


def _put(ws, r: int, c: int, v: Any):
    """Write a value; text that starts with '=' stays text (no formula injection)."""
    cell = ws.cell(r, c)
    v = _plain(v)
    cell.value = v
    if isinstance(v, str) and v.startswith("="):
        cell.data_type = "s"
    return cell


def _rows(ws) -> List[List[Any]]:
    rows = [[c.value for c in row] for row in ws.iter_rows()]
    while rows and all(v is None for v in rows[-1]):
        rows.pop()
    width = max((i + 1 for r in rows for i, v in enumerate(r) if v is not None), default=0)
    return [r[:width] for r in rows]


def _sheet_title(name: str, used: set) -> str:
    base = re.sub(r"[\[\]:*?/\\]", "_", str(name)).strip("' ")[:31] or "Sheet"
    title, n = base, 2
    while title.lower() in used:
        tail = f" ({n})"
        title = base[: 31 - len(tail)] + tail
        n += 1
    used.add(title.lower())
    return title


def _autofit(ws, header: bool = True) -> None:
    from openpyxl.styles import Alignment, Font, PatternFill
    from openpyxl.utils import get_column_letter
    widths: Dict[int, int] = {}
    for row in ws.iter_rows(max_row=500):
        for c in row:
            if c.value is not None:
                longest = max(len(x) for x in str(c.value).split("\n"))
                widths[c.column] = max(widths.get(c.column, 0), min(60, longest))
    for c, w in widths.items():
        ws.column_dimensions[get_column_letter(c)].width = max(8, w + 2.5)
    if header and ws.max_row > 1:
        for c in ws[1]:
            c.font = Font(bold=True)
            c.fill = PatternFill("solid", fgColor="FFE9ECEF")
            c.alignment = Alignment(vertical="center", wrap_text=True)
        ws.freeze_panes = "A2"


def _json_value(v: Any) -> Any:
    if isinstance(v, (_dt.datetime, _dt.date, _dt.time)):
        return v.isoformat()
    return v


# --------------------------------------------------------------------------
# Conversions: Word / Excel / PowerPoint -> PDF
# --------------------------------------------------------------------------

def word_to_pdf(input_path: str, output_path: str, engine: str = "auto", progress: ProgressFn = None) -> Dict[str, Any]:
    need_file(input_path)
    ensure_parent(output_path)
    note = None
    if engine != "builtin" and office_available("word"):
        _say(progress, 15, "Đang chuyển đổi bằng Microsoft Word...")
        try:
            _office_convert("word", input_path, output_path, 17)
            return result(output_path, [input_path], engine="Microsoft Word", page_count=_pdf_pages(output_path))
        except Exception as e:
            if engine == "office" or _ext(input_path) not in (".docx", ".docm"):
                raise RuntimeError(f"Microsoft Word không mở được tệp này: {e}")
            note = "Microsoft Word không phản hồi, đã dùng bộ dựng tích hợp."
    elif engine == "office":
        raise RuntimeError("Máy này chưa cài Microsoft Word. Hãy chọn bộ dựng tích hợp.")
    if _ext(input_path) not in (".docx", ".docm"):
        raise ValueError(f"Tệp {_ext(input_path)} cần Microsoft Word trên máy. Hãy lưu lại thành .docx rồi thử lại.")
    from services.office_processing.pdf_render import docx_to_pdf
    _say(progress, 30, "Đang dựng trang PDF...")
    open_docx(input_path)
    pages = docx_to_pdf(input_path, output_path)
    return result(output_path, [input_path], engine="Tích hợp", page_count=pages, message=note)


def excel_to_pdf(input_path: str, output_path: str, engine: str = "auto", orientation: str = "auto", grid: bool = True, progress: ProgressFn = None) -> Dict[str, Any]:
    need_file(input_path)
    ensure_parent(output_path)
    note = None
    # Excel uses the workbook's own print setup, so explicit layout choices go to the built-in engine
    custom_layout = orientation != "auto"
    if engine == "office" or (engine == "auto" and not custom_layout and _ext(input_path) in (".xlsx", ".xlsm", ".xls")):
        if office_available("excel"):
            _say(progress, 15, "Đang chuyển đổi bằng Microsoft Excel...")
            try:
                _office_convert("excel", input_path, output_path, 0)
                return result(output_path, [input_path], engine="Microsoft Excel", page_count=_pdf_pages(output_path))
            except Exception as e:
                if engine == "office":
                    raise RuntimeError(f"Microsoft Excel không mở được tệp này: {e}")
                note = "Microsoft Excel không phản hồi, đã dùng bộ dựng tích hợp."
        elif engine == "office":
            raise RuntimeError("Máy này chưa cài Microsoft Excel. Hãy chọn bộ dựng tích hợp.")
    from services.office_processing.pdf_render import workbook_to_pdf
    _say(progress, 25, "Đang đọc bảng tính...")
    wb = open_workbook(input_path)
    _say(progress, 50, "Đang dựng trang PDF...")
    pages = workbook_to_pdf(wb, output_path, orientation, grid=grid)
    return result(output_path, [input_path], engine="Tích hợp", page_count=pages, message=note)


def powerpoint_to_pdf(input_path: str, output_path: str, progress: ProgressFn = None) -> Dict[str, Any]:
    need_file(input_path)
    if not office_available("powerpoint"):
        raise RuntimeError("Chuyển PowerPoint sang PDF cần Microsoft PowerPoint trên máy.")
    ensure_parent(output_path)
    _say(progress, 20, "Đang chuyển đổi bằng Microsoft PowerPoint...")
    _office_convert("powerpoint", input_path, output_path, 32)
    return result(output_path, [input_path], engine="Microsoft PowerPoint", page_count=_pdf_pages(output_path))


def _pdf_pages(path: str) -> int:
    import fitz
    with fitz.open(path) as d:
        return len(d)


# --------------------------------------------------------------------------
# PDF -> Word / Excel / PowerPoint
# --------------------------------------------------------------------------

def _open_pdf(path: str, password: Optional[str] = None):
    import fitz
    need_file(path)
    doc = fitz.open(path)
    if doc.needs_pass and not doc.authenticate(password or ""):
        doc.close()
        raise ValueError("PDF có mật khẩu. Hãy gỡ mật khẩu trước khi chuyển đổi.")
    return doc


def _require_text(doc, pages: List[int]) -> None:
    if not any(doc[p - 1].get_text("text").strip() for p in pages[:30]):
        raise ValueError("PDF này là bản quét (không có lớp chữ). Hãy dùng công cụ OCR PDF trước rồi chuyển đổi.")


def pdf_to_word(input_path: str, output_path: str, pages: Optional[str] = None, mode: str = "layout", progress: ProgressFn = None) -> Dict[str, Any]:
    ensure_parent(output_path)
    doc = _open_pdf(input_path)
    try:
        wanted = parse_pages(pages, len(doc))
        _require_text(doc, wanted)
        if mode == "text":
            import docx
            out = docx.Document()
            for i, n in enumerate(wanted):
                _say(progress, int(i * 95 / len(wanted)), f"Trang {i + 1}/{len(wanted)}")
                if i:
                    out.add_page_break()
                for block in doc[n - 1].get_text("blocks", sort=True):
                    text = " ".join(_plain(block[4]).split()) if block[6] == 0 else ""
                    if text:
                        out.add_paragraph(text)
            out.save(output_path)
            return result(output_path, [input_path], page_count=len(wanted))
    finally:
        doc.close()
    logging.getLogger().setLevel(logging.ERROR)
    from pdf2docx import Converter
    _say(progress, 10, "Đang phân tích bố cục trang...")
    cv = Converter(input_path)
    try:
        cv.convert(output_path, pages=[n - 1 for n in wanted])
    finally:
        cv.close()
    return result(output_path, [input_path], page_count=len(wanted))


def _page_tables(page) -> List[List[List[str]]]:
    try:
        found = page.find_tables()
        return [[[(c or "").strip() for c in row] for row in t.extract()] for t in found.tables if t.row_count > 0]
    except Exception:
        return []


def _page_grid(page) -> List[List[str]]:
    """Rebuild rows/columns from word positions when a page has no ruled table."""
    lines: Dict[int, List[tuple]] = {}
    for x0, y0, x1, y1, word, *_ in page.get_text("words", sort=True):
        key = next((k for k in lines if abs(k - (y0 + y1) / 2) < 4), None)
        lines.setdefault(int((y0 + y1) / 2) if key is None else key, []).append((x0, x1, word))
    rows = []
    for y in sorted(lines):
        cells: List[List[Any]] = []
        for x0, x1, word in sorted(lines[y]):
            if cells and x0 - cells[-1][1] < 9:
                cells[-1][1] = x1
                cells[-1][2] += " " + word
            else:
                cells.append([x0, x1, word])
        rows.append(cells)
    starts: List[float] = []
    for row in rows:
        for x0, _, _ in row:
            if not any(abs(x0 - s) < 14 for s in starts):
                starts.append(x0)
    starts.sort()
    grid = []
    for row in rows:
        line = [""] * len(starts)
        for x0, _, text in row:
            i = min(range(len(starts)), key=lambda j: abs(starts[j] - x0))
            line[i] = f"{line[i]} {text}".strip()
        grid.append(line)
    return grid


def pdf_to_excel(input_path: str, output_path: str, pages: Optional[str] = None, layout: str = "per_page", numbers: str = "en", progress: ProgressFn = None) -> Dict[str, Any]:
    """layout: per_page (one sheet per page) | single (everything stacked on one sheet)."""
    import openpyxl
    ensure_parent(output_path)
    doc = _open_pdf(input_path)
    wb = openpyxl.Workbook()
    wb.remove(wb.active)
    used: set = set()
    tables = 0
    try:
        wanted = parse_pages(pages, len(doc))
        _require_text(doc, wanted)
        single = wb.create_sheet("Data") if layout == "single" else None
        header: Optional[List[str]] = None
        row_at = 1
        for i, n in enumerate(wanted):
            _say(progress, int(i * 95 / len(wanted)), f"Trang {i + 1}/{len(wanted)}")
            found = _page_tables(doc[n - 1])
            tables += len(found)
            blocks = found or [_page_grid(doc[n - 1])]
            blocks = [b for b in blocks if b]
            if not blocks:
                continue
            ws = single if single is not None else wb.create_sheet(_sheet_title(f"Trang {n}", used))
            if single is None:
                row_at = 1
            for b in blocks:
                if single is not None and header is not None and b and b[0] == header:
                    b = b[1:]  # repeated header on the next page
                elif single is not None and header is None and found:
                    header = b[0]
                for row in b:
                    for c, v in enumerate(row, 1):
                        if v:
                            _put(ws, row_at, c, v if numbers == "text" else parse_number(v, numbers))
                    row_at += 1
                if single is None:
                    row_at += 1
        if not wb.worksheets:
            raise ValueError("Không tìm thấy dữ liệu trong các trang đã chọn.")
        for ws in wb.worksheets:
            _autofit(ws, header=tables > 0)
        wb.save(output_path)
    finally:
        doc.close()
    msg = f"Đã nhận dạng {tables} bảng." if tables else "Không thấy bảng có kẻ khung, dữ liệu được xếp cột theo vị trí chữ."
    return result(output_path, [input_path], tables=tables, message=msg)


def pdf_to_powerpoint(input_path: str, output_path: str, pages: Optional[str] = None, dpi: int = 150, progress: ProgressFn = None) -> Dict[str, Any]:
    from pptx import Presentation
    from pptx.util import Pt
    ensure_parent(output_path)
    doc = _open_pdf(input_path)
    try:
        wanted = parse_pages(pages, len(doc))
        prs = Presentation()
        first = doc[wanted[0] - 1].rect
        prs.slide_width, prs.slide_height = Pt(first.width), Pt(first.height)
        for i, n in enumerate(wanted):
            _say(progress, int(i * 95 / len(wanted)), f"Trang {i + 1}/{len(wanted)}")
            page = doc[n - 1]
            slide = prs.slides.add_slide(prs.slide_layouts[6])
            pix = page.get_pixmap(dpi=max(72, min(300, int(dpi))))
            scale = min(first.width / page.rect.width, first.height / page.rect.height)
            w, h = page.rect.width * scale, page.rect.height * scale
            slide.shapes.add_picture(io.BytesIO(pix.tobytes("png")), Pt((first.width - w) / 2), Pt((first.height - h) / 2), Pt(w), Pt(h))
            text = page.get_text("text").strip()
            if text:
                slide.notes_slide.notes_text_frame.text = _plain(text)[:8000]
        prs.save(output_path)
    finally:
        doc.close()
    return result(output_path, [input_path], page_count=len(wanted), message="Mỗi trang là một ảnh sắc nét, nội dung chữ nằm trong phần ghi chú của slide.")


# --------------------------------------------------------------------------
# Word <-> Excel
# --------------------------------------------------------------------------

def _table_matrix(t) -> List[List[str]]:
    rows = []
    for r in t.rows:
        line, last = [], None
        for c in r.cells:
            line.append("" if c._tc is last else c.text.strip())
            last = c._tc
        rows.append(line)
    return rows


def word_to_excel(input_path: str, output_path: str, include_text: bool = False, numbers: str = "en", progress: ProgressFn = None) -> Dict[str, Any]:
    import openpyxl
    need_file(input_path)
    ensure_parent(output_path)
    work = tempfile.mkdtemp(prefix="hpx_office_")
    try:
        doc = open_docx(_modern_docx(input_path, work))
        wb = openpyxl.Workbook()
        wb.remove(wb.active)
        used: set = set()
        for i, t in enumerate(doc.tables, 1):
            ws = wb.create_sheet(_sheet_title(f"Bảng {i}", used))
            for r, row in enumerate(_table_matrix(t), 1):
                for c, v in enumerate(row, 1):
                    if v:
                        _put(ws, r, c, v if numbers == "text" else parse_number(v, numbers))
            _autofit(ws)
        n = len(doc.tables)
        if include_text or not n:
            ws = wb.create_sheet(_sheet_title("Nội dung", used))
            for p in doc.paragraphs:
                if p.text.strip():
                    ws.append([_plain(p.text.strip()).lstrip("=")])
            ws.column_dimensions["A"].width = 100
        wb.save(output_path)
    finally:
        shutil.rmtree(work, ignore_errors=True)
    return result(output_path, [input_path], tables=n, message=f"Đã xuất {n} bảng." if n else "Tài liệu không có bảng, đã xuất từng đoạn văn thành một dòng.")


def _shade_cell(cell, fill: str) -> None:
    from docx.oxml import OxmlElement
    from docx.oxml.ns import qn
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), fill)
    cell._tc.get_or_add_tcPr().append(shd)


def excel_to_word(input_path: str, output_path: str, orientation: str = "auto", header: bool = True, progress: ProgressFn = None) -> Dict[str, Any]:
    import docx
    from docx.enum.section import WD_ORIENT
    from docx.shared import Cm, Pt
    from services.office_processing.pdf_render import format_cell
    ensure_parent(output_path)
    wb = open_workbook(input_path)
    doc = docx.Document()
    doc.styles["Normal"].font.name = "Arial"
    doc.styles["Normal"].font.size = Pt(10)
    matrices = []
    for ws in wb.worksheets:
        rows = [[format_cell(c.value, c.number_format) for c in row] for row in ws.iter_rows()]
        while rows and not any(rows[-1]):
            rows.pop()
        width = max((i + 1 for r in rows for i, v in enumerate(r) if v), default=0)
        if width:
            matrices.append((ws.title, [r[:width] for r in rows]))
    if not matrices:
        raise ValueError("Bảng tính không có dữ liệu.")
    total_rows = sum(len(m) for _, m in matrices)
    if total_rows > 5000:
        raise ValueError(f"Bảng tính có {total_rows} dòng. Word chỉ phù hợp tối đa 5000 dòng, hãy tách nhỏ tệp trước.")
    sec = doc.sections[0]
    sec.page_width, sec.page_height = Cm(21), Cm(29.7)
    if orientation == "landscape" or (orientation == "auto" and max(len(m[0]) for _, m in matrices) > 6):
        sec.orientation = WD_ORIENT.LANDSCAPE
        sec.page_width, sec.page_height = sec.page_height, sec.page_width
    sec.left_margin = sec.right_margin = sec.top_margin = sec.bottom_margin = Cm(1.8)
    done = 0
    for i, (title, rows) in enumerate(matrices):
        if i:
            doc.add_page_break()
        doc.add_heading(title, level=1)
        t = doc.add_table(rows=len(rows), cols=len(rows[0]))
        t.style = "Table Grid"
        for r, row in enumerate(rows):
            cells = t.rows[r].cells
            for c, v in enumerate(row):
                p = cells[c].paragraphs[0]
                run = p.add_run(_plain(v))
                run.font.size = Pt(9)
                if header and r == 0:
                    run.bold = True
                    _shade_cell(cells[c], "E9ECEF")
            done += 1
            if done % 50 == 0:
                _say(progress, int(done * 95 / total_rows), f"Dòng {done}/{total_rows}")
    doc.save(output_path)
    return result(output_path, [input_path], tables=len(matrices))


# --------------------------------------------------------------------------
# Word <-> Markdown / HTML / text
# --------------------------------------------------------------------------

def _heading_level(p) -> int:
    name = (p.style.name or "") if p.style is not None else ""
    if name == "Title":
        return 1
    m = re.match(r"Heading (\d)", name)
    return min(6, int(m.group(1))) if m else 0


def _is_list(p) -> Optional[str]:
    name = (p.style.name or "") if p.style is not None else ""
    if name.startswith("List Number"):
        return "ol"
    if name.startswith("List") or (p._p.pPr is not None and p._p.pPr.numPr is not None):
        return "ul"
    return None


def word_export(input_path: str, output_path: str, fmt: str = "md", progress: ProgressFn = None) -> Dict[str, Any]:
    """Export .docx to Markdown, HTML or plain text."""
    from html import escape
    need_file(input_path)
    ensure_parent(output_path)
    work = tempfile.mkdtemp(prefix="hpx_office_")
    try:
        doc = open_docx(_modern_docx(input_path, work))
        out: List[str] = []
        prev_list = None
        for block in doc.iter_inner_content():
            if hasattr(block, "rows"):
                if prev_list and fmt == "html":
                    out.append(f"</{prev_list}>")
                prev_list = None
                m = _table_matrix(block)
                if fmt == "md" and m:
                    clean = [[c.replace("|", "\\|").replace("\n", "<br>") for c in r] for r in m]
                    out += ["", "| " + " | ".join(clean[0]) + " |", "|" + " --- |" * len(clean[0])]
                    out += ["| " + " | ".join(r) + " |" for r in clean[1:]] + [""]
                elif fmt == "html":
                    out.append("<table>" + "".join("<tr>" + "".join(f"<td>{escape(c)}</td>" for c in r) + "</tr>" for r in m) + "</table>")
                else:
                    out += ["\t".join(r) for r in m] + [""]
                continue
            text = block.text.strip()
            lst = _is_list(block) if text else None
            if fmt == "txt":
                out.append(("- " if lst else "") + text)
                continue
            if fmt == "html" and lst != prev_list:
                if prev_list:
                    out.append(f"</{prev_list}>")
                if lst:
                    out.append(f"<{lst}>")
            prev_list = lst
            if not text:
                if fmt == "md":
                    out.append("")
                continue
            inline = ""
            for r in block.runs:
                t = r.text
                if not t:
                    continue
                if fmt == "html":
                    t = escape(t)
                    t = f"<strong>{t}</strong>" if r.bold else t
                    t = f"<em>{t}</em>" if r.italic else t
                elif t.strip():
                    core = t.strip()
                    mark = ("**" if r.bold else "") + ("*" if r.italic else "")
                    if mark:
                        lead, tail = t[: len(t) - len(t.lstrip())], t[len(t.rstrip()):]
                        t = f"{lead}{mark}{core}{mark[::-1]}{tail}"
                inline += t
            inline = (inline or (escape(text) if fmt == "html" else text)).strip()
            lvl = _heading_level(block)
            if fmt == "html":
                out.append(f"<li>{inline}</li>" if lst else f"<h{lvl}>{inline}</h{lvl}>" if lvl else f"<p>{inline}</p>")
            else:
                out.append("#" * lvl + " " + text + "\n" if lvl else f"{'1.' if lst == 'ol' else '-'} {inline}" if lst else inline + "\n")
        if fmt == "html":
            if prev_list:
                out.append(f"</{prev_list}>")
            title = escape(os.path.splitext(os.path.basename(input_path))[0])
            css = "body{font:16px/1.6 system-ui,sans-serif;max-width:760px;margin:40px auto;padding:0 20px}table{border-collapse:collapse}td{border:1px solid #bbb;padding:6px 10px}"
            body = "\n".join(out)
            content = f"<!DOCTYPE html>\n<html><head><meta charset=\"utf-8\"><title>{title}</title><style>{css}</style></head><body>\n{body}\n</body></html>\n"
        else:
            content = re.sub(r"\n{3,}", "\n\n", "\n".join(out)).strip() + "\n"
        with open(output_path, "w", encoding="utf-8") as f:
            f.write(content)
    finally:
        shutil.rmtree(work, ignore_errors=True)
    return result(output_path, [input_path])


_INLINE = re.compile(r"(\*\*\*.+?\*\*\*|\*\*.+?\*\*|(?<!\w)__.+?__(?!\w)|\*[^*\s][^*]*?\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\))")


def _md_inline(p, text: str) -> None:
    for part in _INLINE.split(text):
        if not part:
            continue
        if part.startswith("***") and part.endswith("***") and len(part) > 6:
            r = p.add_run(part[3:-3])
            r.bold = r.italic = True
        elif (part.startswith("**") or part.startswith("__")) and len(part) > 4:
            p.add_run(part[2:-2]).bold = True
        elif part.startswith("`") and part.endswith("`") and len(part) > 2:
            p.add_run(part[1:-1]).font.name = "Consolas"
        elif part.startswith("*") and part.endswith("*") and len(part) > 2:
            p.add_run(part[1:-1]).italic = True
        elif part.startswith("[") and "](" in part:
            label, url = part[1:-1].split("](", 1)
            p.add_run(label).underline = True
            if url != label:
                p.add_run(f" ({url})")
        else:
            p.add_run(part.replace("<br>", "\n"))


def markdown_to_docx(text: str):
    """Small Markdown reader: headings, lists, quotes, code, tables, inline styles."""
    import docx
    from docx.shared import Pt
    doc = docx.Document()
    doc.styles["Normal"].font.name = "Arial"
    doc.styles["Normal"].font.size = Pt(11)
    lines = _plain(text.replace("\r\n", "\n")).split("\n")
    i = 0
    para: List[str] = []

    def flush():
        if para:
            _md_inline(doc.add_paragraph(), " ".join(para))
            para.clear()

    while i < len(lines):
        ln = lines[i]
        s = ln.strip()
        if s.startswith("```"):
            flush()
            i += 1
            code = []
            while i < len(lines) and not lines[i].strip().startswith("```"):
                code.append(lines[i])
                i += 1
            r = doc.add_paragraph().add_run("\n".join(code))
            r.font.name = "Consolas"
            r.font.size = Pt(9.5)
        elif re.match(r"#{1,6}\s", s):
            flush()
            level = len(s) - len(s.lstrip("#"))
            doc.add_heading(re.sub(r"[*`]", "", s[level:].strip()), level=level)
        elif s.startswith("|") and i + 1 < len(lines) and re.fullmatch(r"\|?[\s:|-]+\|?", lines[i + 1].strip()) and "-" in lines[i + 1]:
            flush()
            rows = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                rows.append([c.strip().replace("\\|", "|") for c in re.split(r"(?<!\\)\|", lines[i].strip().strip("|"))])
                i += 1
            del rows[1]
            width = max(len(r) for r in rows)
            t = doc.add_table(rows=len(rows), cols=width)
            t.style = "Table Grid"
            for r, row in enumerate(rows):
                for c, v in enumerate(row):
                    cell = t.cell(r, c)
                    _md_inline(cell.paragraphs[0], v)
                    if r == 0:
                        for run in cell.paragraphs[0].runs:
                            run.bold = True
                        _shade_cell(cell, "E9ECEF")
            continue
        elif re.match(r"[-*+]\s", s):
            flush()
            depth = min(3, 1 + (len(ln) - len(ln.lstrip())) // 2)
            _md_inline(doc.add_paragraph(style="List Bullet" if depth == 1 else f"List Bullet {depth}"), s[2:].strip())
        elif re.match(r"\d+[.)]\s", s):
            flush()
            _md_inline(doc.add_paragraph(style="List Number"), re.sub(r"^\d+[.)]\s+", "", s))
        elif s.startswith(">"):
            flush()
            _md_inline(doc.add_paragraph(style="Quote"), s.lstrip("> ").strip())
        elif re.fullmatch(r"([-*_]\s?){3,}", s):
            flush()
            doc.add_paragraph("_" * 40)
        elif not s:
            flush()
        else:
            para.append(s)
        i += 1
    flush()
    return doc


def read_text(path: str) -> str:
    with open(path, "rb") as f:
        raw = f.read()
    if raw.startswith((b"\xff\xfe", b"\xfe\xff")):
        return raw.decode("utf-16")
    try:
        return raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        return raw.decode("cp1258", errors="replace")


def text_to_document(input_path: str, output_path: str, fmt: str = "docx", progress: ProgressFn = None) -> Dict[str, Any]:
    """Markdown or plain text -> .docx / .pdf."""
    need_file(input_path)
    ensure_parent(output_path)
    text = read_text(input_path)
    if _ext(input_path) in (".md", ".markdown"):
        doc = markdown_to_docx(text)
    else:
        import docx
        doc = docx.Document()
        for ln in _plain(text.replace("\r\n", "\n")).split("\n"):
            doc.add_paragraph(ln)
    if fmt == "docx":
        doc.save(output_path)
    else:
        from services.office_processing.pdf_render import docx_to_pdf
        with tempfile.TemporaryDirectory(prefix="hpx_office_") as work:
            tmp = os.path.join(work, "t.docx")
            doc.save(tmp)
            docx_to_pdf(tmp, output_path)
    return result(output_path, [input_path])


# --------------------------------------------------------------------------
# Word utilities
# --------------------------------------------------------------------------

def _all_paragraphs(doc):
    """Every paragraph in body, tables (nested) and headers/footers, each one once."""
    from docx.table import Table
    seen = set()

    def walk(container):
        for block in container.iter_inner_content():
            if isinstance(block, Table):
                for row in block.rows:
                    for cell in row.cells:
                        if cell._tc not in seen:
                            seen.add(cell._tc)
                            yield from walk(cell)
            else:
                yield block

    yield from walk(doc)
    parts = set()
    for sec in doc.sections:
        for hf in (sec.header, sec.footer, sec.first_page_header, sec.first_page_footer):
            if not hf.is_linked_to_previous and hf.part not in parts:
                parts.add(hf.part)
                yield from walk(hf)


def _replace_in_paragraph(p, pattern: "re.Pattern", repl: Callable[["re.Match"], str]) -> int:
    """Replace across run boundaries, keeping the formatting of the first matched character."""
    runs = [r for item in p.iter_inner_content() for r in (item.runs if hasattr(item, "runs") else [item])]
    runs = [r for r in runs if r.text]
    text = "".join(r.text for r in runs)
    matches = [m for m in pattern.finditer(text) if m.end() > m.start()]
    if not matches:
        return 0
    bounds = []
    pos = 0
    for r in runs:
        bounds.append((pos, pos + len(r.text), r))
        pos += len(r.text)
    for m in reversed(matches):
        new = repl(m)
        first = True
        for start, end, r in bounds:
            if end <= m.start() or start >= m.end():
                continue
            a, b = max(m.start(), start) - start, min(m.end(), end) - start
            r.text = r.text[:a] + (new if first else "") + r.text[b:]
            first = False
    return len(matches)


def word_replace(input_path: str, output_path: str, find: str, replace: str = "", match_case: bool = False, whole_word: bool = False, progress: ProgressFn = None) -> Dict[str, Any]:
    if not find:
        raise ValueError("Hãy nhập nội dung cần tìm.")
    need_file(input_path)
    ensure_parent(output_path)
    pat = re.escape(find)
    if whole_word:
        pat = rf"(?<!\w){pat}(?!\w)"
    rx = re.compile(pat, 0 if match_case else re.IGNORECASE)
    work = tempfile.mkdtemp(prefix="hpx_office_")
    try:
        doc = open_docx(_modern_docx(input_path, work))
        count = sum(_replace_in_paragraph(p, rx, lambda _m: replace) for p in list(_all_paragraphs(doc)))
        if not count:
            raise ValueError(f"Không tìm thấy '{find}' trong tài liệu.")
        doc.save(output_path)
    finally:
        shutil.rmtree(work, ignore_errors=True)
    return result(output_path, [input_path], replacements=count, message=f"Đã thay {count} vị trí.")


_FIELD = re.compile(r"\{\{\s*([^{}]+?)\s*\}\}")


def mail_merge(template_path: str, data_path: str, output_dir: str, name_field: str = "", fmt: str = "docx", limit: int = 0, progress: ProgressFn = None) -> Dict[str, Any]:
    """Fill {{Column}} placeholders of a Word template with each row of a spreadsheet."""
    from services.office_processing.pdf_render import docx_to_pdf, format_cell
    need_file(template_path, "Tệp mẫu Word")
    need_file(data_path, "Tệp dữ liệu")
    if _ext(template_path) not in (".docx", ".docm"):
        raise ValueError("Tệp mẫu phải là .docx")
    ws = open_workbook(data_path).worksheets[0]
    table = [[format_cell(c.value, c.number_format) for c in row] for row in ws.iter_rows()]
    table = [r for r in table if any(r)]
    if len(table) < 2:
        raise ValueError("Tệp dữ liệu cần dòng đầu là tên cột và ít nhất một dòng dữ liệu.")
    head = [h.strip() for h in table[0]]
    fields = {m.group(1).strip().lower() for p in _all_paragraphs(open_docx(template_path)) for m in _FIELD.finditer(p.text)}
    if not fields:
        raise ValueError("Tệp mẫu chưa có ô điền dạng {{Tên cột}}.")
    unknown = sorted(fields - {h.lower() for h in head})
    if unknown:
        raise ValueError(f"Mẫu dùng cột không có trong dữ liệu: {', '.join(unknown)}. Các cột hiện có: {', '.join(h for h in head if h)}")
    rows = table[1:][: int(limit)] if limit else table[1:]
    os.makedirs(output_dir, exist_ok=True)
    stem = os.path.splitext(os.path.basename(template_path))[0]
    files = []
    use_word = fmt == "pdf" and office_available("word")
    for i, row in enumerate(rows, 1):
        _say(progress, int((i - 1) * 100 / len(rows)), f"Văn bản {i}/{len(rows)}")
        rec = {h.lower(): v for h, v in zip(head, row)}
        doc = open_docx(template_path)
        for p in list(_all_paragraphs(doc)):
            _replace_in_paragraph(p, _FIELD, lambda m: rec.get(m.group(1).strip().lower(), ""))
        label = safe_name(rec.get(name_field.strip().lower(), "")) if name_field.strip() and rec.get(name_field.strip().lower()) else f"{stem}_{i:03d}"
        out = unique_path(os.path.join(output_dir, f"{label}.docx"))
        doc.save(out)
        if fmt == "pdf":
            pdf = unique_path(os.path.splitext(out)[0] + ".pdf")
            done = False
            if use_word:
                try:
                    _office_convert("word", out, pdf, 17)
                    done = True
                except Exception:
                    use_word = False
            if not done:
                docx_to_pdf(out, pdf)
            os.remove(out)
            out = pdf
        files.append(out)
    return results(files, [template_path, data_path], message=f"Đã tạo {len(files)} văn bản.")


def merge_word(file_list: List[str], output_path: str, page_break: bool = True, progress: ProgressFn = None) -> Dict[str, Any]:
    """Append documents to the first one, carrying images, links, styles and numbering."""
    from docx.oxml.ns import qn
    if len(file_list) < 2:
        raise ValueError("Cần ít nhất 2 tệp Word để ghép.")
    ensure_parent(output_path)
    work = tempfile.mkdtemp(prefix="hpx_office_")
    try:
        sources = []
        for i, f in enumerate(file_list):
            need_file(f)
            sub = os.path.join(work, str(i))
            os.makedirs(sub)
            sources.append(open_docx(_modern_docx(f, sub)))
        base = sources[0]
        body = base.element.body
        styles = base.styles.element
        have = {s.get(qn("w:styleId")) for s in styles.findall(qn("w:style"))}
        rel_attrs = [qn("r:embed"), qn("r:id"), qn("r:link")]
        for si, src in enumerate(sources[1:], 1):
            _say(progress, int(si * 90 / len(sources)), f"Tệp {si + 1}/{len(sources)}")
            for st in src.styles.element.findall(qn("w:style")):
                if st.get(qn("w:styleId")) not in have:
                    have.add(st.get(qn("w:styleId")))
                    styles.append(copy.deepcopy(st))
            num_map = _copy_numbering(src, base)
            if page_break:
                base.add_page_break()
            for el in src.element.body:
                if el.tag == qn("w:sectPr"):
                    continue
                new = copy.deepcopy(el)
                for node in new.iter():
                    if node.tag == qn("w:numId") and node.get(qn("w:val")) in num_map:
                        node.set(qn("w:val"), num_map[node.get(qn("w:val"))])
                    if node.tag == qn("w:sectPr"):
                        for ref in node.findall(qn("w:headerReference")) + node.findall(qn("w:footerReference")):
                            node.remove(ref)
                    for a in rel_attrs:
                        rid = node.get(a)
                        rel = src.part.rels.get(rid) if rid else None
                        if rel is None:
                            continue
                        if rel.is_external:
                            node.set(a, base.part.relate_to(rel.target_ref, rel.reltype, is_external=True))
                        elif "image" in rel.reltype:
                            node.set(a, base.part.get_or_add_image(io.BytesIO(rel.target_part.blob))[0])
                        else:
                            node.set(a, base.part.relate_to(rel.target_part, rel.reltype))
                last = body.find(qn("w:sectPr"))
                last.addprevious(new) if last is not None else body.append(new)
        base.save(output_path)
    finally:
        shutil.rmtree(work, ignore_errors=True)
    return result(output_path, file_list, message=f"Đã ghép {len(file_list)} tài liệu.")


def _copy_numbering(src, dst) -> Dict[str, str]:
    from docx.oxml.ns import qn
    try:
        s = src.part.numbering_part.element
        d = dst.part.numbering_part.element
    except Exception:
        return {}
    abs_ids = [int(a.get(qn("w:abstractNumId"))) for a in d.findall(qn("w:abstractNum"))]
    num_ids = [int(n.get(qn("w:numId"))) for n in d.findall(qn("w:num"))]
    next_abs, next_num = max(abs_ids, default=0) + 1, max(num_ids, default=0) + 1
    abs_map, num_map = {}, {}
    first_num = d.find(qn("w:num"))
    for a in s.findall(qn("w:abstractNum")):
        new = copy.deepcopy(a)
        abs_map[a.get(qn("w:abstractNumId"))] = str(next_abs)
        new.set(qn("w:abstractNumId"), str(next_abs))
        next_abs += 1
        nsid = new.find(qn("w:nsid"))
        if nsid is not None:
            new.remove(nsid)
        first_num.addprevious(new) if first_num is not None else d.append(new)
    for n in s.findall(qn("w:num")):
        new = copy.deepcopy(n)
        num_map[n.get(qn("w:numId"))] = str(next_num)
        new.set(qn("w:numId"), str(next_num))
        ref = new.find(qn("w:abstractNumId"))
        ref.set(qn("w:val"), abs_map.get(ref.get(qn("w:val")), ref.get(qn("w:val"))))
        next_num += 1
        d.append(new)
    return num_map


# --------------------------------------------------------------------------
# Excel utilities
# --------------------------------------------------------------------------

def _copy_sheet(src, dst) -> None:
    for row in src.iter_rows():
        for c in row:
            if c.value is None and not c.has_style:
                continue
            if type(c).__name__ == "MergedCell":
                continue
            n = _put(dst, c.row, c.column, c.value)
            if c.has_style:
                n.font, n.fill, n.border = copy.copy(c.font), copy.copy(c.fill), copy.copy(c.border)
                n.alignment, n.number_format = copy.copy(c.alignment), c.number_format
    for k, d in src.column_dimensions.items():
        if d.width:
            dst.column_dimensions[k].width = d.width
    for k, d in src.row_dimensions.items():
        if d.height:
            dst.row_dimensions[k].height = d.height
    for m in src.merged_cells.ranges:
        dst.merge_cells(str(m))


def merge_excel(file_list: List[str], output_path: str, mode: str = "sheets", add_source: bool = True, progress: ProgressFn = None) -> Dict[str, Any]:
    """mode: sheets (one sheet per source sheet) | stack (append rows, matching columns by name)."""
    import openpyxl
    if len(file_list) < 2:
        raise ValueError("Cần ít nhất 2 bảng tính để gộp.")
    ensure_parent(output_path)
    out = openpyxl.Workbook()
    out.remove(out.active)
    used: set = set()
    headers: List[str] = []
    records: List[Dict[str, Any]] = []
    for i, f in enumerate(file_list):
        _say(progress, int(i * 90 / len(file_list)), f"Tệp {i + 1}/{len(file_list)}")
        wb = open_workbook(f)
        stem = os.path.splitext(os.path.basename(f))[0]
        for ws in wb.worksheets:
            if mode == "sheets":
                name = stem if len(wb.worksheets) == 1 else f"{stem[:18]} {ws.title}"
                _copy_sheet(ws, out.create_sheet(_sheet_title(name, used)))
                continue
            rows = _rows(ws)
            if not rows:
                continue
            head: List[str] = []
            for c, h in enumerate(rows[0], 1):
                name = str(h).strip() if h is not None else f"Cột {c}"
                while name in head:
                    name += "_"
                head.append(name)
            headers += [h for h in head if h not in headers]
            for r in rows[1:]:
                if any(v is not None for v in r):
                    rec = dict(zip(head, r))
                    rec["\0src"] = os.path.basename(f)
                    records.append(rec)
    if mode == "stack":
        ws = out.create_sheet("Data")
        cols = headers + (["Nguồn"] if add_source else [])
        for c, h in enumerate(cols, 1):
            _put(ws, 1, c, h)
        for r, rec in enumerate(records, 2):
            for c, h in enumerate(headers, 1):
                if rec.get(h) is not None:
                    _put(ws, r, c, rec[h])
            if add_source:
                _put(ws, r, len(cols), rec["\0src"])
        _autofit(ws)
        msg = f"Đã gộp {len(records)} dòng từ {len(file_list)} tệp."
    else:
        msg = f"Đã gộp {len(out.worksheets)} trang tính."
    out.save(output_path)
    return result(output_path, file_list, message=msg)


def split_excel(input_path: str, output_dir: str, mode: str = "sheet", column: str = "", rows_per_file: int = 1000, progress: ProgressFn = None) -> Dict[str, Any]:
    """mode: sheet | column (one file per distinct value) | rows (fixed number of rows)."""
    import openpyxl
    need_file(input_path)
    os.makedirs(output_dir, exist_ok=True)
    stem = os.path.splitext(os.path.basename(input_path))[0]
    files: List[str] = []
    wb = open_workbook(input_path)
    groups: List[Tuple[str, List[List[Any]]]] = []
    if mode == "sheet":
        for ws in wb.worksheets:
            new = openpyxl.Workbook()
            new.active.title = ws.title
            _copy_sheet(ws, new.active)
            out = unique_path(os.path.join(output_dir, safe_name(f"{stem}_{ws.title}") + ".xlsx"))
            new.save(out)
            files.append(out)
        return results(files, [input_path], message=f"Đã tách thành {len(files)} tệp.")
    data = _rows(wb.worksheets[0])
    if len(data) < 2:
        raise ValueError("Trang tính đầu tiên cần dòng tiêu đề và ít nhất một dòng dữ liệu.")
    head, body = data[0], data[1:]
    if mode == "column":
        names = [str(h).strip().lower() if h is not None else "" for h in head]
        key = column.strip().lower()
        if key in names and key:
            idx = names.index(key)
        elif re.fullmatch(r"[a-z]{1,2}", key) and openpyxl.utils.column_index_from_string(key.upper()) <= len(head):
            idx = openpyxl.utils.column_index_from_string(key.upper()) - 1
        else:
            raise ValueError(f"Không thấy cột '{column}'. Các cột hiện có: {', '.join(str(h) for h in head if h is not None)}")
        buckets: Dict[str, List[List[Any]]] = {}
        for r in body:
            buckets.setdefault(str(r[idx]) if r[idx] is not None else "(trống)", []).append(r)
        if len(buckets) > 500:
            raise ValueError(f"Cột này có {len(buckets)} giá trị khác nhau (tối đa 500 tệp).")
        groups = list(buckets.items())
    else:
        n = max(1, int(rows_per_file))
        groups = [(f"{i // n + 1:03d}", body[i:i + n]) for i in range(0, len(body), n)]
    for i, (label, rows) in enumerate(groups):
        _say(progress, int(i * 100 / len(groups)), f"Tệp {i + 1}/{len(groups)}")
        new = openpyxl.Workbook()
        ws = new.active
        ws.title = _sheet_title(label, set())
        for r, row in enumerate([head] + rows, 1):
            for c, v in enumerate(row, 1):
                if v is not None:
                    _put(ws, r, c, v)
        _autofit(ws)
        out = unique_path(os.path.join(output_dir, safe_name(f"{stem}_{label}") + ".xlsx"))
        new.save(out)
        files.append(out)
    return results(files, [input_path], message=f"Đã tách thành {len(files)} tệp.")


def convert_sheet(input_path: str, output_path: str, fmt: str = "xlsx", sheet: str = "", delimiter: str = ",", progress: ProgressFn = None) -> Dict[str, Any]:
    """Convert between xlsx, xls, csv, tsv and json (list of records)."""
    import openpyxl
    need_file(input_path)
    ensure_parent(output_path)
    if _ext(input_path) == ".json":
        data = json.loads(read_text(input_path))
        if isinstance(data, dict):
            data = next((v for v in data.values() if isinstance(v, list)), [data])
        if not isinstance(data, list) or not data:
            raise ValueError("JSON cần là một danh sách bản ghi.")
        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = "Data"
        if all(isinstance(r, dict) for r in data):
            head: List[str] = []
            for r in data:
                head += [k for k in r if k not in head]
            table = [head] + [[r.get(h) for h in head] for r in data]
        else:
            table = [r if isinstance(r, list) else [r] for r in data]
        for r, row in enumerate(table, 1):
            for c, v in enumerate(row, 1):
                if v is not None:
                    _put(ws, r, c, json.dumps(v, ensure_ascii=False) if isinstance(v, (dict, list)) else v)
        _autofit(ws)
    else:
        wb = open_workbook(input_path)
        if fmt == "xlsx" and _ext(input_path) in (".csv", ".tsv"):
            _autofit(wb.active)
    if fmt == "xlsx":
        wb.save(output_path)
        return result(output_path, [input_path])
    if sheet.strip() and sheet.strip() not in wb.sheetnames:
        raise ValueError(f"Không có trang tính '{sheet}'. Hiện có: {', '.join(wb.sheetnames)}")
    rows = _rows(wb[sheet.strip()] if sheet.strip() else wb.worksheets[0])
    if fmt == "json":
        if not rows:
            raise ValueError("Trang tính không có dữ liệu.")
        head = [str(h) if h is not None else f"col{i}" for i, h in enumerate(rows[0], 1)]
        with open(output_path, "w", encoding="utf-8") as f:
            json.dump([{h: _json_value(v) for h, v in zip(head, r)} for r in rows[1:]], f, ensure_ascii=False, indent=2)
    else:
        with open(output_path, "w", encoding="utf-8-sig", newline="") as f:
            w = csv.writer(f, delimiter="\t" if fmt == "tsv" else (delimiter or ",")[0])
            for r in rows:
                w.writerow(["" if v is None else _json_value(v) for v in r])
    others = len(wb.sheetnames) - 1
    return result(output_path, [input_path], message=f"Đã xuất một trang tính, còn {others} trang khác trong tệp." if others and not sheet.strip() else None)


def clean_excel(input_path: str, output_path: str, trim: bool = True, drop_empty: bool = True, dedupe: bool = True, normalize_case: str = "none", progress: ProgressFn = None) -> Dict[str, Any]:
    """Tidy every sheet: trim spaces, drop blank rows/columns, remove duplicates. Formulas become values."""
    import openpyxl
    ensure_parent(output_path)
    wb = open_workbook(input_path)
    out = openpyxl.Workbook()
    out.remove(out.active)
    blank = dup = trimmed = 0
    for ws in wb.worksheets:
        rows = _rows(ws)
        clean = []
        seen = set()
        for i, row in enumerate(rows):
            new = []
            for v in row:
                if isinstance(v, str):
                    w = " ".join(v.replace("\u00a0", " ").split(" ")).strip() if not trim else re.sub(r"[ \t\u00a0]+", " ", v).strip()
                    if i > 0 and normalize_case != "none":
                        w = {"upper": w.upper(), "lower": w.lower(), "title": w.title()}.get(normalize_case, w)
                    if w != v:
                        trimmed += 1
                    v = w if w != "" else None
                new.append(v)
            if drop_empty and all(v is None for v in new):
                blank += 1
                continue
            if dedupe and i > 0:
                key = tuple((type(v).__name__, v) for v in new)
                if key in seen:
                    dup += 1
                    continue
                seen.add(key)
            clean.append(new)
        if drop_empty and clean:
            keep = [c for c in range(len(clean[0])) if any(r[c] is not None for r in clean)]
            clean = [[r[c] for c in keep] for r in clean]
        dst = out.create_sheet(ws.title)
        for r, row in enumerate(clean, 1):
            for c, v in enumerate(row, 1):
                if v is not None:
                    _put(dst, r, c, v)
        _autofit(dst)
    out.save(output_path)
    return result(output_path, [input_path], removed_duplicates=dup, removed_blank=blank,
                  message=f"Đã xóa {dup} dòng trùng, {blank} dòng trống và làm sạch {trimmed} ô.")


def extract_media(input_path: str, output_dir: str, progress: ProgressFn = None) -> Dict[str, Any]:
    """Save every embedded picture/video of a docx, xlsx or pptx file."""
    need_file(input_path)
    if not zipfile.is_zipfile(input_path):
        raise ValueError("Chỉ hỗ trợ .docx, .xlsx và .pptx không đặt mật khẩu.")
    os.makedirs(output_dir, exist_ok=True)
    files = []
    with zipfile.ZipFile(input_path) as z:
        items = [n for n in z.namelist() if "/media/" in n and not n.endswith("/")]
        for n in items:
            out = unique_path(os.path.join(output_dir, safe_name(os.path.basename(n))))
            with z.open(n) as src, open(out, "wb") as dst:
                shutil.copyfileobj(src, dst)
            files.append(out)
    if not files:
        raise ValueError("Tài liệu không chứa ảnh hoặc video nhúng.")
    return results(files, [input_path], message=f"Đã trích xuất {len(files)} tệp phương tiện.")
