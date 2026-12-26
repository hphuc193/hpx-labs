import os
import subprocess
import tempfile
import unittest

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
ESBUILD = os.path.join(ROOT, 'node_modules', 'esbuild', 'bin', 'esbuild')


@unittest.skipUnless(os.path.exists(ESBUILD), 'npm packages are not installed')
class TestNotchConfig(unittest.TestCase):
    def test_settings_and_default_actions(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = os.path.join(tmp, 'notch.test.mjs')
            src = os.path.join(ROOT, 'tests', 'unit', 'notch.test.ts')
            for cmd in (['node', ESBUILD, src, '--bundle', '--platform=node', '--format=esm', '--jsx=automatic', '--log-level=error',
                         '--banner:js=import { createRequire } from "module"; const require = createRequire(import.meta.url);', f'--outfile={out}'],
                        ['node', out]):
                r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, encoding='utf-8')
                self.assertEqual(r.returncode, 0, r.stderr)


if __name__ == '__main__':
    unittest.main()
