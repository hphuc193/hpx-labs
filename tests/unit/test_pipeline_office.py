"""Office steps of the pipeline engine, and that the UI catalogue mirrors it."""
import os
import re
import shutil
import sys
import tempfile
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, ROOT)

import fitz
from docx import Document
from openpyxl import Workbook, load_workbook

from services.automation.pipeline import STEPS, run_pipeline


class OfficePipelineTests(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.mkdtemp(prefix="hpx_pipe_")
        self.addCleanup(shutil.rmtree, self.d, True)

    def p(self, name):
        return os.path.join(self.d, name)

    def test_ui_catalogue_mirrors_engine(self):
        with open(os.path.join(ROOT, "apps/desktop/renderer/src/lib/pipelineSteps.ts"), encoding="utf-8") as f:
            ui = set(re.findall(r"type: '([a-z]+\.[a-z_]+)'", f.read()))
        self.assertEqual(ui, set(STEPS))

    def test_word_replace_then_pdf_then_number(self):
        doc = Document()
        doc.add_paragraph("Hop dong cua An")
        doc.save(self.p("a.docx"))
        r = run_pipeline(self.p("a.docx"), [
            {"type": "word.replace", "params": {"find": "An", "replace": "Binh"}},
            {"type": "word.to_pdf"}, {"type": "pdf.page_numbers"},
        ], self.d)
        with fitz.open(r["output_path"]) as pdf:
            text = pdf[0].get_text().replace("\xa0", " ")
        self.assertIn("Binh", text)
        self.assertIn("1 / 1", text)

    def test_excel_clean(self):
        wb = Workbook()
        for row in (("a", "b"), (1, 2), (1, 2), (3, 4)):
            wb.active.append(row)
        wb.save(self.p("a.xlsx"))
        r = run_pipeline(self.p("a.xlsx"), [{"type": "excel.clean", "params": {}}], self.d)
        out = load_workbook(r["output_path"])
        self.assertEqual(out.active.max_row, 3)
        out.close()

    def test_pdf_redact_to_word(self):
        pdf = fitz.open()
        page = pdf.new_page()
        page.insert_text((72, 90), "Phone 0901234567")
        page.insert_text((72, 130), "open text")
        pdf.save(self.p("a.pdf"))
        pdf.close()
        r = run_pipeline(self.p("a.pdf"), [{"type": "pdf.redact", "params": {"terms": "0901234567; nothing"}}, {"type": "pdf.to_word"}], self.d)
        text = "".join(x.text for x in Document(r["output_path"]).paragraphs)
        self.assertNotIn("0901234567", text)
        self.assertIn("open text", text)


if __name__ == "__main__":
    unittest.main()
