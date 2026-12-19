import unittest
import math

class TestCanvasInteractionMath(unittest.TestCase):
    """
    Unit tests for canvas navigation math, cursor-centered zooming,
    and diagram orthogonal routing logic.
    """

    def test_screen_to_document_transformation(self):
        # Client mouse at (250, 200), canvas offset (50, 50), pan (100, 50), zoom 2.0
        client_x, client_y = 250, 200
        canvas_rect_left, canvas_rect_top = 50, 50
        pan_x, pan_y = 100, 50
        zoom = 2.0

        # canvas_pos = (clientX - rect.left, clientY - rect.top) = (200, 150)
        # doc_pos = (canvas_pos - pan) / zoom = (200 - 100) / 2.0 = 50, (150 - 50) / 2.0 = 50
        canvas_x = client_x - canvas_rect_left
        canvas_y = client_y - canvas_rect_top
        doc_x = (canvas_x - pan_x) / zoom
        doc_y = (canvas_y - pan_y) / zoom

        self.assertEqual(doc_x, 50.0)
        self.assertEqual(doc_y, 50.0)

        # Inverse transformation: documentToScreen
        scr_x = doc_x * zoom + pan_x + canvas_rect_left
        scr_y = doc_y * zoom + pan_y + canvas_rect_top
        self.assertEqual(scr_x, client_x)
        self.assertEqual(scr_y, client_y)

    def test_cursor_centered_zoom_formula(self):
        # When zooming at a specific cursor point, that document point must remain
        # at the exact same screen position before and after zooming.
        mouse_x, mouse_y = 300, 250
        old_pan_x, old_pan_y = 40, 60
        old_zoom = 1.0
        new_zoom = 1.5

        # Document point under cursor before zoom
        doc_x = (mouse_x - old_pan_x) / old_zoom  # 260.0
        doc_y = (mouse_y - old_pan_y) / old_zoom  # 190.0

        # Calculate new pan
        new_pan_x = mouse_x - doc_x * new_zoom
        new_pan_y = mouse_y - doc_y * new_zoom

        # Verify that the same document point maps back to (mouse_x, mouse_y) with new_zoom and new_pan
        mapped_x = doc_x * new_zoom + new_pan_x
        mapped_y = doc_y * new_zoom + new_pan_y

        self.assertAlmostEqual(mapped_x, mouse_x, places=5)
        self.assertAlmostEqual(mapped_y, mouse_y, places=5)

    def test_fit_to_viewport(self):
        doc_w, doc_h = 1000, 500
        view_w, view_h = 600, 400
        padding = 40

        avail_w = view_w - padding * 2  # 520
        avail_h = view_h - padding * 2  # 320

        scale_x = avail_w / doc_w  # 0.52
        scale_y = avail_h / doc_h  # 0.64
        zoom = min(scale_x, scale_y, 1.0)  # 0.52

        pan_x = (view_w - doc_w * zoom) / 2  # (600 - 520) / 2 = 40
        pan_y = (view_h - doc_h * zoom) / 2  # (400 - 260) / 2 = 70

        self.assertAlmostEqual(zoom, 0.52, places=2)
        self.assertEqual(pan_x, 40.0)
        self.assertEqual(pan_y, 70.0)

    def test_snap_to_grid(self):
        def snap(val, step=10):
            return round(val / step) * step

        self.assertEqual(snap(13, 10), 10)
        self.assertEqual(snap(16, 10), 20)
        self.assertEqual(snap(45, 20), 40)
        self.assertEqual(snap(55, 20), 60)

    def test_image_bounding_box_handles(self):
        # Image crop box at (100, 100) with dimensions 400x300
        box_x, box_y, box_w, box_h = 100, 100, 400, 300
        handles = {
            'nw': (box_x, box_y),
            'n': (box_x + box_w / 2, box_y),
            'ne': (box_x + box_w, box_y),
            'e': (box_x + box_w, box_y + box_h / 2),
            'se': (box_x + box_w, box_y + box_h),
            's': (box_x + box_w / 2, box_y + box_h),
            'sw': (box_x, box_y + box_h),
            'w': (box_x, box_y + box_h / 2),
        }

        self.assertEqual(handles['nw'], (100, 100))
        self.assertEqual(handles['n'], (300, 100))
        self.assertEqual(handles['ne'], (500, 100))
        self.assertEqual(handles['e'], (500, 250))
        self.assertEqual(handles['se'], (500, 400))
        self.assertEqual(handles['s'], (300, 400))
        self.assertEqual(handles['sw'], (100, 400))
        self.assertEqual(handles['w'], (100, 250))

    def test_rubberband_selection_intersection(self):
        # A: Rubberband selection box at (50, 50, 200, 200)
        # B: Element box 1 at (100, 100, 50, 50) -> inside -> intersects
        # C: Element box 2 at (300, 300, 50, 50) -> outside -> does not intersect
        def rects_intersect(a, b):
            return not (a[0] + a[2] < b[0] or b[0] + b[2] < a[0] or a[1] + a[3] < b[1] or b[1] + b[3] < a[1])

        sel = (50, 50, 200, 200)
        el_inside = (100, 100, 50, 50)
        el_outside = (300, 300, 50, 50)
        el_edge = (240, 240, 50, 50) # overlaps boundary

        self.assertTrue(rects_intersect(sel, el_inside))
        self.assertFalse(rects_intersect(sel, el_outside))
        self.assertTrue(rects_intersect(sel, el_edge))

    def test_batch_element_translation(self):
        # Multiple elements moved together by (dx=15, dy=-10)
        dx, dy = 15, -10
        elements = [
            {'id': 'e1', 'x': 50, 'y': 50},
            {'id': 'e2', 'x': 120, 'y': 80},
            {'id': 'e3', 'x': 200, 'y': 300} # unselected
        ]
        selected_ids = ['e1', 'e2']

        moved = []
        for el in elements:
            if el['id'] in selected_ids:
                moved.append({'id': el['id'], 'x': el['x'] + dx, 'y': el['y'] + dy})
            else:
                moved.append(dict(el))

        self.assertEqual(moved[0], {'id': 'e1', 'x': 65, 'y': 40})
        self.assertEqual(moved[1], {'id': 'e2', 'x': 135, 'y': 70})
        self.assertEqual(moved[2], {'id': 'e3', 'x': 200, 'y': 300})

    def test_histogram_normalization(self):
        # Array of color bins with max value 500
        bins = [100, 250, 500, 50]
        max_val = max(bins)
        normalized = [round((b / max_val) * 100) for b in bins]
        self.assertEqual(normalized, [20, 50, 100, 10])

if __name__ == "__main__":
    unittest.main()
