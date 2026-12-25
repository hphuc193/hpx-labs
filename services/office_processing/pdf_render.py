"""
Built-in Word/Excel -> PDF renderer (ReportLab).

Used when Microsoft Office is not installed, and for fast previews. It keeps
text, fonts styles, colours, lists, tables, images, page size and headers, but
it is not a full layout engine: floating shapes and text boxes are skipped.
"""
import datetime as _dt
import io
import os
from typing import Any, Dict, List, Optional
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY, TA_LEFT, TA_RIGHT
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Image, LongTable, PageBreak, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

_FAMILIES = {
    "sans": ("arial.ttf", "arialbd.ttf", "ariali.ttf", "arialbi.ttf"),
    "serif": ("times.ttf", "timesbd.ttf", "timesi.ttf", "timesbi.ttf"),
    "mono": ("consola.ttf", "consolab.ttf", "consolai.ttf", "consolaz.ttf"),
}
_registered: Dict[str, str] = {}


def _family(kind: str) -> str:
    """Register a Unicode font family from Windows Fonts once; fall back to Helvetica."""
    if kind in _registered:
        return _registered[kind]
    folder = os.path.join(os.environ.get("WINDIR", "C:\\Windows"), "Fonts")
    files = [os.path.join(folder, f) for f in _FAMILIES[kind]]
    if not all(os.path.isfile(f) for f in files):
        _registered[kind] = "Helvetica" if kind == "sans" else _family("sans")
        return _registered[kind]
    name = f"HPX{kind}"
    for suffix, path in zip(("", "-B", "-I", "-BI"), files):
        pdfmetrics.registerFont(TTFont(name + suffix, path))
    pdfmetrics.registerFontFamily(name, normal=name, bold=name + "-B", italic=name + "-I", boldItalic=name + "-BI")
    _registered[kind] = name
    return name


def _font_for(name: Optional[str]) -> str:
    n = (name or "").lower()
    if any(k in n for k in ("times", "serif", "georgia", "garamond", "cambria", "roman")) and "sans" not in n:
        return _family("serif")
    if any(k in n for k in ("courier", "consol", "mono")):
        return _family("mono")
    return _family("sans")


# --------------------------------------------------------------------------
# DOCX
# --------------------------------------------------------------------------

def _style_chain(style):
    while style is not None:
        yield style
        style = style.base_style


def _inherited(style, getter):
    for s in _style_chain(style):
        v = getter(s)
        if v is not None:
            return v
    return None


def _run_markup(run, base_font: str) -> str:
    text = escape(run.text).replace("\t", "&nbsp;&nbsp;&nbsp;&nbsp;").replace("\n", "<br/>")
    if not text:
        return ""
    attrs = []
    f = run.font
    if f.name:
        face = _font_for(f.name)
        if face != base_font:
            attrs.append(f'face="{face}"')
    if f.size:
        attrs.append(f'size="{f.size.pt:g}"')
    try:
        if f.color is not None and f.color.rgb is not None:
            attrs.append(f'color="#{f.color.rgb}"')
    except Exception:
        pass
    if attrs:
        text = f"<font {' '.join(attrs)}>{text}</font>"
    if run.bold:
        text = f"<b>{text}</b>"
    if run.italic:
        text = f"<i>{text}</i>"
    if run.underline:
        text = f"<u>{text}</u>"
    if f.strike:
        text = f"<strike>{text}</strike>"
    if f.superscript:
        text = f"<super>{text}</super>"
    elif f.subscript:
        text = f"<sub>{text}</sub>"
    return text


_ALIGN = {0: TA_LEFT, 1: TA_CENTER, 2: TA_RIGHT, 3: TA_JUSTIFY}


class _DocxRenderer:
    def __init__(self, doc, width: float):
        self.doc = doc
        self.width = width
        self.counters: Dict[Any, int] = {}
        self._styles: Dict[Any, ParagraphStyle] = {}

    def paragraph_style(self, p) -> ParagraphStyle:
        st = p.style
        size = _inherited(st, lambda s: s.font.size)
        size_pt = size.pt if size else 11.0
        # The largest explicit run size drives the line height
        run_sizes = [r.font.size.pt for r in p.runs if r.font.size]
        lead_size = max(run_sizes) if run_sizes else size_pt
        name = _inherited(st, lambda s: s.font.name)
        font = _font_for(name)
        color = None
        for s in _style_chain(st):
            try:
                if s.font.color is not None and s.font.color.rgb is not None:
                    color = f"#{s.font.color.rgb}"
                    break
            except Exception:
                pass
        pf = p.paragraph_format
        align = p.alignment if p.alignment is not None else _inherited(st, lambda s: getattr(s, "paragraph_format", None) and s.paragraph_format.alignment)

        def dim(attr, default):
            v = getattr(pf, attr)
            if v is None:
                v = _inherited(st, lambda s: getattr(s, "paragraph_format", None) and getattr(s.paragraph_format, attr))
            return v.pt if v is not None else default

        left = max(0.0, min(dim("left_indent", 0.0), self.width * 0.5))
        first = max(-left, min(dim("first_line_indent", 0.0), self.width * 0.4))
        key = (font, size_pt, lead_size, color, int(align) if align is not None else 0, left, first, dim("space_before", 0.0), dim("space_after", 6.0),
               bool(_inherited(st, lambda s: s.font.bold)), bool(_inherited(st, lambda s: s.font.italic)))
        if key not in self._styles:
            face = font
            if key[9] or key[10]:
                suffix = {(True, False): "-B", (False, True): "-I", (True, True): "-BI"}[(key[9], key[10])]
                face = font + suffix if font.startswith("HPX") else font
            self._styles[key] = ParagraphStyle(
                f"s{len(self._styles)}", fontName=face, fontSize=size_pt, leading=lead_size * 1.28,
                textColor=colors.HexColor(color) if color else colors.black, alignment=_ALIGN.get(key[4], TA_LEFT),
                leftIndent=left, firstLineIndent=first, spaceBefore=key[7], spaceAfter=key[8],
                splitLongWords=1,
            )
        return self._styles[key]

    def list_prefix(self, p) -> Optional[tuple]:
        """(bullet text, indent) for list paragraphs."""
        num = p._p.pPr.numPr if p._p.pPr is not None else None
        style_name = (p.style.name or "") if p.style is not None else ""
        level = 0
        fmt = None
        num_id = None
        if num is not None and num.numId is not None:
            num_id = num.numId.val
            level = num.ilvl.val if num.ilvl is not None else 0
            if num_id == 0:
                return None
            fmt = self._num_format(num_id, level)
        elif style_name.startswith("List Bullet"):
            fmt = "bullet"
        elif style_name.startswith("List Number"):
            fmt, num_id = "decimal", style_name
        if fmt is None:
            return None
        if fmt == "bullet":
            return ("\u2022", 14 + 16 * level)
        key = (num_id, level)
        self.counters[key] = self.counters.get(key, 0) + 1
        for k in list(self.counters):
            if k[0] == num_id and isinstance(k[1], int) and k[1] > level:
                del self.counters[k]
        n = self.counters[key]
        if fmt in ("lowerLetter", "upperLetter"):
            label = chr(96 + (n - 1) % 26 + 1)
            label = label.upper() if fmt == "upperLetter" else label
        else:
            label = str(n)
        return (f"{label}.", 18 + 16 * level)

    def _num_format(self, num_id: int, level: int) -> str:
        from docx.oxml.ns import qn
        try:
            root = self.doc.part.numbering_part.element
            for n in root.findall(qn("w:num")):
                if n.get(qn("w:numId")) == str(num_id):
                    abs_id = n.find(qn("w:abstractNumId")).get(qn("w:val"))
                    for a in root.findall(qn("w:abstractNum")):
                        if a.get(qn("w:abstractNumId")) == abs_id:
                            for lvl in a.findall(qn("w:lvl")):
                                if lvl.get(qn("w:ilvl")) == str(level):
                                    return lvl.find(qn("w:numFmt")).get(qn("w:val"))
        except Exception:
            pass
        return "bullet"

    def images(self, p, max_width: float) -> List[Any]:
        from docx.oxml.ns import qn
        out = []
        for drawing in p._p.iter(qn("w:drawing")):
            blip = next(drawing.iter(qn("a:blip")), None)
            ext = next(drawing.iter(qn("wp:extent")), None)
            rid = blip.get(qn("r:embed")) if blip is not None else None
            if not rid:
                continue
            try:
                from PIL import Image as PILImage
                blob = p.part.related_parts[rid].blob
                with PILImage.open(io.BytesIO(blob)) as im:
                    im = im.convert("RGBA") if im.mode in ("P", "LA", "RGBA") else im.convert("RGB")
                    w, h = im.size
                    buf = io.BytesIO()
                    im.save(buf, "PNG") if im.mode == "RGBA" else im.save(buf, "JPEG", quality=90)
                if ext is not None:
                    w, h = int(ext.get("cx")) / 12700, int(ext.get("cy")) / 12700
                scale = min(1.0, max_width / w, 640 / h)
                buf.seek(0)
                img = Image(buf, width=w * scale, height=h * scale)
                img.hAlign = {1: "CENTER", 2: "RIGHT"}.get(int(p.alignment) if p.alignment is not None else 0, "LEFT")
                out.append(img)
            except Exception:
                continue  # EMF/WMF or damaged pictures: skip the picture, keep the text
        return out

    def paragraph(self, p, max_width: float) -> List[Any]:
        from docx.oxml.ns import qn
        style = self.paragraph_style(p)
        parts = []
        for item in p.iter_inner_content():
            runs = item.runs if hasattr(item, "runs") else [item]
            for r in runs:
                parts.append(_run_markup(r, style.fontName))
        markup = "".join(parts)
        flow: List[Any] = []
        has_break = any(br.get(qn("w:type")) == "page" for br in p._p.iter(qn("w:br")))
        prefix = self.list_prefix(p)
        if markup.strip():
            if prefix:
                bullet, indent = prefix
                st = ParagraphStyle("li", parent=style, leftIndent=indent, firstLineIndent=0, bulletIndent=max(0, indent - 13), spaceAfter=min(style.spaceAfter, 3),
                                    bulletFontName=_family("sans"), bulletFontSize=style.fontSize)
                flow.append(Paragraph(markup, st, bulletText=bullet))
            else:
                flow.append(Paragraph(markup, style))
        imgs = self.images(p, max_width)
        flow.extend(imgs)
        if not flow and not has_break:
            flow.append(Spacer(1, style.leading * 0.8))
        if has_break:
            flow.append(PageBreak())
        return flow

    def table(self, t, max_width: float) -> Any:
        rows = [list(r.cells) for r in t.rows]
        if not rows:
            return Spacer(1, 1)
        ncols = max(len(r) for r in rows)
        widths = [c.width.pt if c.width is not None else None for c in t.columns][:ncols]
        widths += [None] * (ncols - len(widths))
        known = sum(w for w in widths if w)
        missing = sum(1 for w in widths if not w)
        fill = max(30.0, (max_width - known) / missing) if missing else 0
        widths = [w or fill for w in widths]
        scale = min(1.0, max_width / sum(widths))
        widths = [w * scale for w in widths]
        data, cmds = [], [("VALIGN", (0, 0), (-1, -1), "TOP"), ("LEFTPADDING", (0, 0), (-1, -1), 5), ("RIGHTPADDING", (0, 0), (-1, -1), 5),
                          ("TOPPADDING", (0, 0), (-1, -1), 3), ("BOTTOMPADDING", (0, 0), (-1, -1), 3)]
        style_name = (t.style.name if t.style is not None else "") or ""
        if "Normal" not in style_name or self._has_borders(t):
            cmds.append(("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#8a8a8a")))
        seen: Dict[int, tuple] = {}
        for ri, cells in enumerate(rows):
            line = []
            for ci in range(ncols):
                if ci >= len(cells):
                    line.append("")
                    continue
                cell = cells[ci]
                k = id(cell._tc)
                if k in seen:  # merged cell: extend the span, draw content once
                    r0, c0, _, _ = seen[k]
                    seen[k] = (r0, c0, ri, ci)
                    line.append("")
                    continue
                seen[k] = (ri, ci, ri, ci)
                inner: List[Any] = []
                for p in cell.paragraphs:
                    inner.extend(x for x in self.paragraph(p, widths[ci] - 10) if not isinstance(x, PageBreak))
                for nested in cell.tables:
                    inner.append(self.table(nested, widths[ci] - 10))
                line.append(inner or "")
                shade = self._shade(cell)
                if shade:
                    cmds.append(("BACKGROUND", (ci, ri), (ci, ri), shade))
            data.append(line)
        for r0, c0, r1, c1 in seen.values():
            if (r0, c0) != (r1, c1):
                cmds.append(("SPAN", (c0, r0), (c1, r1)))
        table = Table(data, colWidths=widths, style=TableStyle(cmds), splitInRow=1)
        table.spaceAfter = 8
        table.spaceBefore = 4
        return table

    @staticmethod
    def _has_borders(t) -> bool:
        from docx.oxml.ns import qn
        return next(t._tbl.iter(qn("w:tblBorders"), qn("w:tcBorders")), None) is not None

    @staticmethod
    def _shade(cell):
        from docx.oxml.ns import qn
        pr = cell._tc.tcPr
        shd = pr.find(qn("w:shd")) if pr is not None else None
        fill = shd.get(qn("w:fill")) if shd is not None else None
        if fill and len(fill) == 6 and fill.lower() not in ("ffffff",):
            try:
                return colors.HexColor(f"#{fill}")
            except Exception:
                return None
        return None


def docx_to_pdf(input_path: str, output_path: str, max_blocks: Optional[int] = None) -> int:
    """Render a .docx with the built-in engine. Returns the page count."""
    import docx
    doc = docx.Document(input_path)
    sec = doc.sections[0]
    page = (sec.page_width.pt if sec.page_width else A4[0], sec.page_height.pt if sec.page_height else A4[1])
    margins = [m.pt if m is not None else 72 for m in (sec.left_margin, sec.right_margin, sec.top_margin, sec.bottom_margin)]
    width = page[0] - margins[0] - margins[1] - 12
    r = _DocxRenderer(doc, width)
    story: List[Any] = []
    for i, block in enumerate(doc.iter_inner_content()):
        if max_blocks and i >= max_blocks:
            break
        if hasattr(block, "rows"):
            story.append(r.table(block, width))
        else:
            story.extend(r.paragraph(block, width))
    head = " ".join(p.text for p in sec.header.paragraphs if p.text.strip())
    foot = " ".join(p.text for p in sec.footer.paragraphs if p.text.strip())
    pages = [0]

    def decorate(canvas, _doc):
        pages[0] += 1
        canvas.setFont(_family("sans"), 8.5)
        canvas.setFillColor(colors.HexColor("#555555"))
        if head:
            canvas.drawCentredString(page[0] / 2, page[1] - max(18, margins[2] / 2), head[:160])
        if foot:
            canvas.drawCentredString(page[0] / 2, max(14, margins[3] / 2), foot[:160])

    pdf = SimpleDocTemplate(output_path, pagesize=page, leftMargin=margins[0], rightMargin=margins[1], topMargin=margins[2], bottomMargin=margins[3],
                            title=doc.core_properties.title or os.path.splitext(os.path.basename(input_path))[0], author=doc.core_properties.author or "")
    pdf.build(story or [Spacer(1, 1)], onFirstPage=decorate, onLaterPages=decorate)
    return pages[0]


# --------------------------------------------------------------------------
# XLSX
# --------------------------------------------------------------------------

def format_cell(value: Any, number_format: str = "General") -> str:
    """Approximate Excel's display text for the common number formats."""
    if value is None:
        return ""
    if isinstance(value, bool):
        return "TRUE" if value else "FALSE"
    if isinstance(value, _dt.datetime):
        return value.strftime("%d/%m/%Y") if (value.hour, value.minute, value.second) == (0, 0, 0) else value.strftime("%d/%m/%Y %H:%M")
    if isinstance(value, _dt.date):
        return value.strftime("%d/%m/%Y")
    if isinstance(value, _dt.time):
        return value.strftime("%H:%M")
    if isinstance(value, (int, float)):
        fmt = (number_format or "General").split(";")[0]
        decimals = 0
        if "." in fmt:
            for ch in fmt.split(".", 1)[1]:
                if ch in "0#?":
                    decimals += 1
                else:
                    break
        if "%" in fmt:
            return f"{value * 100:.{decimals}f}%"
        if "#,##" in fmt or "0,0" in fmt:
            return f"{value:,.{decimals}f}"
        if fmt not in ("General", "@") and "0" in fmt:
            return f"{value:.{decimals}f}"
        return f"{value:.10g}" if isinstance(value, float) else str(value)
    return str(value)


def _argb(color) -> Optional[str]:
    rgb = getattr(color, "rgb", None)
    if isinstance(rgb, str) and len(rgb) == 8 and rgb[:2] != "00":
        return f"#{rgb[2:]}"
    return None


def workbook_to_pdf(wb, output_path: str, orientation: str = "auto", sheets: Optional[List[str]] = None, grid: bool = True, max_rows: int = 20000) -> int:
    from openpyxl.utils import get_column_letter
    names = [n for n in (sheets or wb.sheetnames) if n in wb.sheetnames]
    story: List[Any] = []
    base = _family("sans")
    page_sizes = []
    margin = 30
    for si, name in enumerate(names):
        ws = wb[name]
        if not hasattr(ws, "iter_rows"):
            continue
        nrows, ncols = min(ws.max_row or 0, max_rows), min(ws.max_column or 0, 200)
        while ncols > 1 and all(ws.cell(r, ncols).value is None for r in range(1, min(nrows, 400) + 1)):
            ncols -= 1
        widths = []
        for c in range(1, ncols + 1):
            dim = ws.column_dimensions.get(get_column_letter(c))
            w = dim.width if dim is not None and dim.width and dim.customWidth else None
            if w is None:
                longest = max((len(format_cell(ws.cell(r, c).value, ws.cell(r, c).number_format)) for r in range(1, min(nrows, 200) + 1)), default=4)
                w = max(6, min(48, longest + 2))
            widths.append(w * 5.6)
        total = sum(widths) or 100
        wide = orientation == "landscape" or (orientation == "auto" and total > A4[0] - 2 * margin)
        size = landscape(A4) if wide else A4
        page_sizes.append(size)
        avail = size[0] - 2 * margin - 2
        scale = min(1.0, avail / total)
        fs = max(4.5, 9 * scale)
        widths = [w * scale for w in widths]
        cmds: List[Any] = [("VALIGN", (0, 0), (-1, -1), "MIDDLE"), ("LEFTPADDING", (0, 0), (-1, -1), 3), ("RIGHTPADDING", (0, 0), (-1, -1), 3),
                           ("TOPPADDING", (0, 0), (-1, -1), 2), ("BOTTOMPADDING", (0, 0), (-1, -1), 2)]
        if grid:
            cmds.append(("GRID", (0, 0), (-1, -1), 0.35, colors.HexColor("#c4c4c4")))
        styles: Dict[Any, ParagraphStyle] = {}
        data = []
        for r in range(1, nrows + 1):
            row = []
            for c in range(1, ncols + 1):
                cell = ws.cell(r, c)
                text = format_cell(cell.value, cell.number_format)
                f = cell.font
                numeric = isinstance(cell.value, (int, float)) and not isinstance(cell.value, bool)
                h = cell.alignment.horizontal if cell.alignment else None
                align = {"center": TA_CENTER, "centerContinuous": TA_CENTER, "right": TA_RIGHT, "left": TA_LEFT}.get(h, TA_RIGHT if numeric else TA_LEFT)
                size_pt = max(4.5, min(24.0, float((f.sz if f is not None else None) or 11) * 0.82 * scale))
                col = _argb(f.color) if f is not None and f.color is not None else None
                key = (align, round(size_pt, 1), col)
                if key not in styles:
                    styles[key] = ParagraphStyle(f"c{si}_{len(styles)}", fontName=base, fontSize=size_pt, leading=size_pt * 1.22, alignment=align,
                                                 textColor=colors.HexColor(col) if col else colors.black, splitLongWords=1)
                markup = escape(text).replace("\n", "<br/>")
                if markup and f is not None and f.b:
                    markup = f"<b>{markup}</b>"
                if markup and f is not None and f.i:
                    markup = f"<i>{markup}</i>"
                row.append(Paragraph(markup, styles[key]) if markup else "")
                if cell.fill is not None and cell.fill.fill_type == "solid":
                    bg = _argb(cell.fill.fgColor)
                    if bg:
                        cmds.append(("BACKGROUND", (c - 1, r - 1), (c - 1, r - 1), colors.HexColor(bg)))
            data.append(row)
        for m in getattr(ws, "merged_cells", None).ranges if getattr(ws, "merged_cells", None) else []:
            if m.max_row <= nrows and m.max_col <= ncols:
                cmds.append(("SPAN", (m.min_col - 1, m.min_row - 1), (m.max_col - 1, m.max_row - 1)))
        title = ParagraphStyle("t", fontName=base, fontSize=11, leading=15, spaceAfter=6)
        block = [Paragraph(f"<b>{escape(name)}</b>", title)] if len(names) > 1 else []
        if data and ncols:
            block.append(LongTable(data, colWidths=widths, style=TableStyle(cmds), repeatRows=1 if nrows > 1 else 0, splitInRow=1))
        story.append((size, block))
        del fs
    if not story:
        raise ValueError("Bảng tính không có dữ liệu để xuất.")

    # One template per page orientation so sheets can differ
    from reportlab.platypus import BaseDocTemplate, Frame, NextPageTemplate, PageTemplate
    pages = [0]

    def footer(canvas, doc):
        pages[0] += 1
        canvas.setFont(base, 7.5)
        canvas.setFillColor(colors.HexColor("#777777"))
        canvas.drawCentredString(canvas._pagesize[0] / 2, 14, str(pages[0]))

    def tpl(tid, size):
        return PageTemplate(tid, [Frame(margin, margin, size[0] - 2 * margin, size[1] - 2 * margin, 0, 0, 0, 0)], onPage=footer, pagesize=size)

    ids = {A4: "p", landscape(A4): "l"}
    first = ids[story[0][0]]
    templates = sorted([tpl("p", A4), tpl("l", landscape(A4))], key=lambda x: x.id != first)
    doc = BaseDocTemplate(output_path, pageTemplates=templates, pagesize=story[0][0])
    flow: List[Any] = []
    for i, (size, block) in enumerate(story):
        if i:
            flow += [NextPageTemplate(ids[size]), PageBreak()]
        flow += block or [Spacer(1, 1)]
    doc.build(flow)
    return pages[0]
