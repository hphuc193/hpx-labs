// Run by test_notch_config.py: bundled with esbuild (ships with Vite), then executed by Node
import assert from 'node:assert/strict';
import { DEFAULT_ACTIONS, extsFromMime, fitsExts, LIMITS, LOOKS, normalizeNotch, NOTCH_DEFAULTS, quickTools, readableOn, specOf, toolOf, usable } from '../../apps/desktop/renderer/src/notch/config';
import { defaults } from '../../apps/desktop/renderer/src/lib/toolSpecs';

// Damaged settings never break the notch
for (const bad of [null, undefined, 5, 'x', [], { width: 'abc', shape: 'blob', bg: 'red', actions: 'no', modules: {} }]) {
  const n = normalizeNotch(bad as any);
  assert.equal(n.enabled, false);
  assert.equal(n.shape, NOTCH_DEFAULTS.shape);
  assert.equal(n.bg, NOTCH_DEFAULTS.bg);
  assert.ok(n.width >= LIMITS.width[0] && n.width <= LIMITS.width[1]);
  assert.ok(Array.isArray(n.actions) && Array.isArray(n.modules));
}
assert.equal(NOTCH_DEFAULTS.hideOnDesktop, false);
assert.equal(normalizeNotch({ hideOnDesktop: true } as any).hideOnDesktop, true);
assert.equal(normalizeNotch({ hideOnDesktop: 'yes' } as any).hideOnDesktop, false);
assert.equal(normalizeNotch({ panelWidth: 99999 } as any).panelWidth, LIMITS.panelWidth[1]);
assert.deepEqual(normalizeNotch({ actions: [{ id: 'a', tool: 'gone' }] } as any).actions, []);
assert.deepEqual(normalizeNotch(normalizeNotch({ enabled: true } as any)), normalizeNotch({ enabled: true } as any));

// Every default action points to a real tool, and its options exist in that tool
assert.equal(new Set(DEFAULT_ACTIONS.map((a) => a.id)).size, DEFAULT_ACTIONS.length);
for (const a of DEFAULT_ACTIONS) {
  assert.ok(quickTools.some((t) => t.id === a.tool), a.tool);
  const d = defaults(specOf(a));
  for (const [k, v] of Object.entries(a.values || {})) {
    const f: any = specOf(a).fields.find((x) => x.key === k);
    assert.ok(f && k in d, `${a.id}.${k}`);
    if (f.options) assert.ok(f.options.some((o: any) => o.v === v), `${a.id}.${k}=${v}`);
  }
  assert.ok(toolOf(a).icon);
}

// Tiles follow the kind of file being dragged
const shown = (mimes: string[]) => DEFAULT_ACTIONS.filter((a) => fitsExts(a, extsFromMime(mimes), mimes.length)).map((a) => a.id);
assert.ok(shown(['image/png']).includes('webp'));
assert.ok(!shown(['image/png']).includes('mp3'));
assert.ok(shown(['video/mp4']).includes('mp3'));
assert.ok(!shown(['application/pdf']).includes('webp'));
assert.equal(usable(DEFAULT_ACTIONS.find((a) => a.id === 'webp')!, ['C:\\a.mp4']).length, 0);
assert.equal(usable(DEFAULT_ACTIONS.find((a) => a.id === 'webp')!, ['C:\\a.PNG', 'C:\\b.mp4']).length, 1);

for (const l of LOOKS) assert.match(readableOn(l.values.bg!), /^#[0-9a-f]{6}$/i);
console.log('ok');
