// Favourites 1, 2, 3 (22 Nov 2026): the private file, saving from one fresh helper answer, the proof, the plain words,
// and `skin-auto.mjs fav`. Nothing here talks to Claude: every run uses a private temporary state folder. The end-to-end
// test stands in for the colour helper itself (it answers request.json in this process); it only reads the running
// Claude's process id and start time, so the tool believes a helper is there.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as nodeFs from 'node:fs'
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { spawn, spawnSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  CLAUDE_BINARY, FAV_FILE, HEALTH_PARTS, expectedHealth, HELPER_GEN, LOOK_PARTS, favFromCheck, favMatches, pageContradiction, favOf, favLine, favPartsLine, favSlot, favTickArgs, favWords, favsJson,
  parsePs, readFavs, readPrefs, writePrivateJson,
} from '../skin-lib.mjs'

const tool = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const auto = path.join(tool, 'skin-auto.mjs')
const isPreset = (n) => nodeFs.existsSync(path.join(tool, 'presets', `${n}.css`))
const LOOK = 'chat.font.plex~chat.size.15'
const tmp = () => mkdtempSync(path.join(tmpdir(), 'reskin-fav-'))
const privateState = () => { const d = path.join(tmp(), 'state'); mkdirSync(d, { mode: 0o700 }); chmodSync(d, 0o700); return d }
const putFavs = (dir, value, mode = 0o600) => { const f = path.join(dir, FAV_FILE); writeFileSync(f, typeof value === 'string' ? value : JSON.stringify(value)); chmodSync(f, mode) }
const PAGE_READ = { stable: true, pages: [{ scheme: 'dark', typeMarker: false }] }
const check = (o) => ({ action: 'check', phase: 'done', ok: true, sample: { stable: true, pages: [{ scheme: 'dark', typeMarker: o.type === 'on' || (typeof o.font === 'string' && o.font !== '') }] }, ...o })
// Unit stand-in for the health rule: the answer's own name is what shows. The live test below uses the real rule.
const shows = (a) => a.current
const P = { provenSkin: shows }

test('a stored slot is taken only when it is exactly a combination', () => {
  assert.deepEqual(favOf({ skin: 'oled', look: 'google-sans', headers: true }), { skin: 'oled', look: 'google-sans', headers: true })
  assert.deepEqual(favOf({ skin: 'off', look: null, headers: false, extra: 1 }), { skin: 'off', look: null, headers: false }, 'extra keys are dropped')
  assert.deepEqual(favOf({ skin: 'nord', look: LOOK, headers: false }), { skin: 'nord', look: LOOK, headers: false })
  for (const bad of [null, [], 'oled', { skin: 'Oled', look: null, headers: true }, { skin: '../x', look: null, headers: true }, { skin: 'oled', headers: true },
    { skin: 'oled', look: 'comic', headers: true }, { skin: 'oled', look: 'chat.size.15~chat.font.plex', headers: true }, { skin: 'oled', look: 'chat.font.lato~chat.weight.500', headers: true },
    { skin: 'oled', look: null, headers: 'yes' }, { skin: 'x'.repeat(41), look: null, headers: true }]) {
    assert.equal(favOf(bad), null, JSON.stringify(bad))
  }
})

test('the file: missing is three empty slots; anything else not exactly right is an error for the whole file', () => {
  const d = privateState()
  try {
    assert.deepEqual(readFavs(nodeFs, d), { slots: [null, null, null], bad: [], error: null })
    putFavs(d, { v: 1, slots: [{ skin: 'oled', look: null, headers: true }, null, null] })
    assert.deepEqual(readFavs(nodeFs, d), { slots: [{ skin: 'oled', look: null, headers: true }, null, null], bad: [], error: null })
    putFavs(d, { v: 1, slots: [{ skin: 'oled', look: null, headers: true }, { skin: 'nope!' }, null] })
    const r = readFavs(nodeFs, d)
    assert.deepEqual(r.slots, [null, null, null], 'a damaged file lends no slot')
    assert.deepEqual(r.bad, [2])
    assert.match(r.error, /favourite 2 could not be read/)
    for (const v of [{ v: 1 }, { v: 1, slots: {} }, { v: 1, slots: [null, null] }, { v: 1, slots: [null, null, null, null] }]) {
      putFavs(d, v)
      assert.match(readFavs(nodeFs, d).error, /not in the expected form/, JSON.stringify(v))
    }
    putFavs(d, { v: 2, slots: [] })
    assert.equal(readFavs(nodeFs, d).error, 'unknown version')
    putFavs(d, { v: 1, slots: [] }, 0o644)
    assert.match(readFavs(nodeFs, d).error, /not private/)
    putFavs(d, 'not json')
    assert.match(readFavs(nodeFs, d).error, /not readable JSON/)
  } finally { rmSync(path.dirname(d), { recursive: true, force: true }) }
})

test('slot numbers are exactly 1, 2 or 3', () => {
  assert.deepEqual(['1', '2', '3'].map(favSlot), [1, 2, 3])
  for (const w of ['0', '4', '01', '1.0', ' 1', '', 'one', undefined, 1]) assert.equal(favSlot(w), null, String(w))
})

test('saving takes every part from one helper answer, and refuses anything it cannot prove', () => {
  assert.deepEqual(favFromCheck(check({ current: 'oled', type: 'on', font: 'google-sans' }), { isPreset, provenSkin: shows }), { fav: { skin: 'oled', look: 'google-sans', headers: true } })
  assert.deepEqual(favFromCheck(check({ current: 'off', type: 'off', font: null }), { isPreset, provenSkin: shows }), { fav: { skin: 'off', look: null, headers: false } }, "Claude's own colours can be saved")
  assert.deepEqual(favFromCheck(check({ current: 'nord', type: 'off', font: LOOK }), { isPreset, provenSkin: shows }).fav, { skin: 'nord', look: LOOK, headers: false })
  const why = (o) => favFromCheck(o, { isPreset, provenSkin: shows }).why
  assert.match(why(null), /did not answer/)
  assert.match(why({ action: 'nord' }), /did not answer/)
  assert.match(why(check({ current: 'unknown', type: 'on', font: null })), /not one of Reskin's built-in skins/)
  assert.match(why(check({ current: 'no-such-skin', type: 'on', font: null })), /not one of Reskin's built-in skins/)
  assert.match(why(check({ current: 'oled', type: 'unknown', font: null })), /project headers/)
  assert.match(why(check({ current: 'oled', type: 'on', font: 'unknown' })), /fonts on now could not be proven/)
  assert.match(why(check({ current: 'oled', type: 'on', font: 'chat.font.lato~chat.weight.500' })), /fonts on now could not be proven/)
})

test('the proof: only an answer showing every part matches', () => {
  const f = { skin: 'nord', look: LOOK, headers: false }
  assert.equal(favMatches(f, check({ current: 'nord', font: LOOK, type: 'off' }), P), true)
  assert.equal(favMatches(f, check({ current: 'nord', font: LOOK, type: 'on' }), P), false)
  assert.equal(favMatches(f, check({ current: 'nord', font: 'plex', type: 'off' }), P), false)
  assert.equal(favMatches(f, check({ current: 'oled', font: LOOK, type: 'off' }), P), false)
  assert.equal(favMatches(f, check({ current: 'nord', font: LOOK, type: 'unknown' }), P), false)
  assert.equal(favMatches(f, null), false)
  const plain = { skin: 'off', look: null, headers: true }
  assert.equal(favMatches(plain, check({ current: 'off', font: null, type: 'on' }), P), true)
  assert.equal(favMatches(plain, check({ current: 'off', font: 'unknown', type: 'on' }), P), false, 'unknown fonts never match')
})

test('words, steps and the tick that carries the whole combination', () => {
  const f = { skin: 'nord', look: LOOK, headers: false }
  assert.equal(favWords(f), 'nord · Chat text: IBM Plex Sans, 15px · project headers off')
  assert.equal(favWords({ skin: 'off', look: null, headers: true }), "Claude's own colours · Claude's own fonts · project headers on")
  assert.deepEqual(favLine(f), { skin: 'nord', font: { key: LOOK }, type: false })
  assert.deepEqual(favLine({ skin: 'off', look: null, headers: true }), { skin: 'off', font: 'off', type: true })
  assert.deepEqual(favTickArgs(f), ['tick', 'nord', `--want-font=${LOOK}`, '--want-type=off'])
  assert.deepEqual(favTickArgs({ skin: 'off', look: null, headers: true }), ['tick', 'off', '--want-font=off', '--want-type=on'])
  const line = favsJson([f, null, null], { helper: 'none' })
  assert.ok(line.startsWith('FAVS: '))
  const j = JSON.parse(line.slice(6))
  assert.equal(j.helper, 'none')
  assert.deepEqual(j.slots[0].tick, favTickArgs(f))
  assert.equal(j.slots[1], null)
  const parts = [{ action: `font-${LOOK}`, state: 'failed', is: () => false }, { action: 'type-off', state: 'skipped', is: () => false }]
  assert.equal(favPartsLine(2, 'done', parts, null), 'Favourite 2 only partly went on: skin done, fonts failed, headers not tried. /skin check shows what is on now.')
})

// ---- Through skin-auto, with no helper ----
const runIn = (state, args) => spawnSync(process.execPath, [auto, ...args], { encoding: 'utf8', timeout: 20_000, env: { ...process.env, RESKIN_STATE_DIR: state, SKIN_LOCK_PORT: '47689', RESKIN_LOG: 'off' } })

test('fav with no helper: list and clear work, save and apply are refused, and nothing ever ticks', () => {
  const state = privateState()
  try {
    const all = []
    const r = (args) => { const x = runIn(state, args); all.push(x); return x }
    const list = r(['fav'])
    assert.equal(list.status, 0, list.stdout + list.stderr)
    assert.match(list.stdout, /^FAVS: \{"helper":"none","slots":\[null,null,null\]\}$/m)
    assert.match(list.stdout, /favourite 1: empty/)
    assert.equal(r(['fav', 'list']).status, 0)
    const empty = r(['fav', '1'])
    assert.equal(empty.status, 5)
    assert.match(empty.stdout, /Favourite 1 is empty/)
    putFavs(state, { v: 1, slots: [{ skin: 'nord', look: LOOK, headers: false }, { skin: 'off', look: null, headers: true }, null] })
    const apply = r(['fav', '1'])
    assert.equal(apply.status, 5, apply.stdout)
    assert.match(apply.stdout, /No colour helper is running/)
    const fav = JSON.parse(apply.stdout.split('\n').find((l) => l.startsWith('FAV: ')).slice(5))
    assert.deepEqual(fav, { slot: 1, state: 'refused', helper: 'none', tick: ['tick', 'nord', `--want-font=${LOOK}`, '--want-type=off'] })
    assert.match(r(['fav', 'save', '3']).stdout, /nothing was saved/)
    const clear = r(['fav', 'clear', '2'])
    assert.equal(clear.status, 0)
    assert.match(clear.stdout, /Favourite 2 cleared/)
    assert.deepEqual(readFavs(nodeFs, state).slots, [{ skin: 'nord', look: LOOK, headers: false }, null, null])
    assert.equal(statSync(path.join(state, FAV_FILE)).mode & 0o777, 0o600)
    for (const bad of [['fav', '4'], ['fav', 'banana'], ['fav', 'save'], ['fav', '1', '2'], ['fav', 'clear', 'all'], ['fav', '1', '--tick'], ['fav', 'batch']]) {
      const x = r(bad)
      assert.notEqual(x.status, 0, bad.join(' '))
      assert.match(x.stdout, /RESULT: refused/, bad.join(' '))
    }
    for (const x of all) assert.doesNotMatch(x.stdout + x.stderr, /READY_TO_TICK|Enable Main Process Debugger once|menu ticked|CHILD_READY/)
  } finally { rmSync(path.dirname(state), { recursive: true, force: true }) }
})

test('fav never uses or replaces a favourites file it could not read', () => {
  const state = privateState()
  try {
    // A damaged slot: saving or clearing another one would lose it, and applying a newer format would half-trust it.
    putFavs(state, { v: 1, slots: [{ skin: 'nord', look: null, headers: true }, { skin: 'nope!' }, null] })
    const before = readFileSync(path.join(state, FAV_FILE), 'utf8')
    for (const args of [['fav', 'clear', '1'], ['fav', 'save', '3'], ['fav', '1']]) {
      const x = runIn(state, args)
      assert.equal(x.status, 5, args.join(' ') + x.stdout)
      assert.match(x.stdout, /could not be read \(favourite 2 could not be read\)/)
    }
    assert.equal(readFileSync(path.join(state, FAV_FILE), 'utf8'), before, 'left exactly as it was')
    putFavs(state, { v: 2, slots: [{ skin: 'nord', look: null, headers: true }, null, null] })
    assert.match(runIn(state, ['fav', '1']).stdout, /unknown version/)
    putFavs(state, { v: 1, slots: [{ skin: 'nord', look: null, headers: true }] }, 0o644)
    const x = runIn(state, ['fav', 'clear', '1'])
    assert.equal(x.status, 5, x.stdout)
    assert.match(x.stdout, /could not be read \(not private/)
    assert.equal(statSync(path.join(state, FAV_FILE)).mode & 0o777, 0o644, 'left as it was')
    putFavs(state, { v: 9, slots: [] })
    assert.match(runIn(state, ['fav', 'clear', '1']).stdout, /unknown version/)
  } finally { rmSync(path.dirname(state), { recursive: true, force: true }) }
})

test('a tick may carry a whole look, still checked before anything starts', () => {
  const state = privateState()
  try {
    // A valid whole look is understood (the refusal is about the target, not the font)...
    const ok = runIn(state, ['tick', 'remove', `--want-font=${LOOK}`])
    assert.equal(ok.status, 2, ok.stdout + ok.stderr)
    assert.match(ok.stdout + ok.stderr, /go with a preset/)
    // ...a weight the font does not have, or a look out of order, is refused as before.
    const weight = runIn(state, ['tick', 'remove', '--want-font=chat.font.lato~chat.weight.500'])
    assert.match(weight.stdout + weight.stderr, /Lato has no weight 500/)
    const order = runIn(state, ['tick', 'remove', '--want-font=chat.size.15~chat.font.plex'])
    assert.match(order.stdout + order.stderr, /No font called|Not a font/)
    for (const x of [ok, weight, order]) assert.doesNotMatch(x.stdout + x.stderr, /READY_TO_TICK/)
  } finally { rmSync(path.dirname(state), { recursive: true, force: true }) }
})

// ---- End to end, with this test standing in for the colour helper ----
function claudeProc() {
  const ps = spawnSync('/bin/ps', ['-ax', '-o', 'pid=,comm='], { encoding: 'utf8' })
  const line = ps.stdout.split('\n').find((l) => l.trim().endsWith(CLAUDE_BINARY))
  if (!line) return null
  const pid = Number(line.trim().split(/\s+/)[0])
  return { pid, startMs: parsePs(spawnSync('/bin/ps', ['-o', 'lstart=,comm=', '-p', String(pid)], { encoding: 'utf8', env: { ...process.env, LC_ALL: 'C', TZ: 'UTC' } })).startMs }
}
// A pretend helper: answers each request with what `answer(action, now)` gives, and keeps what is "on".
function fakeHelper(dir, claude, answer) {
  const session = randomUUID()
  writePrivateJson(nodeFs, dir, 'session.json', { v: 1, session, pid: claude.pid, boot: claude.startMs, version: '9.9.9', gen: HELPER_GEN, caps: ['check', 'type', 'font', 'look'], parts: LOOK_PARTS }, randomUUID)
  const now = { current: 'oled', font: null, type: 'off' }
  const seen = []
  const timer = setInterval(() => {
    let req
    try { req = JSON.parse(readFileSync(path.join(dir, 'request.json'), 'utf8')) } catch { return }
    if (req.session !== session || seen.includes(req.nonce)) return
    seen.push(req.nonce)
    const a = answer(req.action, now)
    if (a === null) return
    writePrivateJson(nodeFs, dir, 'ack.json', { session, nonce: req.nonce, action: req.action, phase: 'done', errors: [], ...a }, randomUUID)
  }, 20)
  return { now, actions: () => seen.length, stop: () => clearInterval(timer) }
}
// A check answer the real health rule can prove: the preset's digest and a page showing exactly its colours (as the band
// tests build one), or, for Claude's own colours, a readable page with no skin marker.
const presetCss = (n) => readFileSync(path.join(tool, 'presets', `${n}.css`), 'utf8')
function provable(now) {
  const head = { family: 'x', size: 14, line: 20, weight: 400 }
  const base = { ready: 'complete', typeMarker: now.type === 'on', scheme: 'dark', anchors: { root: true, sidebar: true, content: true, rows: true }, look: { header: head, headerEmph: null } }
  const answer = { ok: true, current: now.current, font: now.font, type: now.type, dark: true }
  if (now.current === 'off') return { ...answer, sample: { stable: true, pages: [{ ...base, marker: false, parts: {} }] } }
  let css
  try { css = presetCss(now.current) } catch { return { ...answer, sample: { stable: true, pages: [{ ...base, marker: true, parts: {} }] } } } // not a preset: provable as nothing
  const want = expectedHealth(css, 'dark')
  const parts = Object.fromEntries(Object.keys(HEALTH_PARTS).map((k) => [k, k in want ? { on: true, v: want[k] } : { on: false, v: null }]))
  if ('pulseWaiting' in want) parts.pulsePaint = { on: true, v: want.pulseWaiting }
  return { ...answer, digest: createHash('sha256').update(css).digest('hex'), sample: { stable: true, pages: [{ ...base, marker: true, parts }] } }
}
const normal = (action, now) => {
  if (action === 'check') return provable(now)
  if (action.startsWith('font-')) { now.font = action === 'font-off' ? null : action.slice(5); return { ok: true, verified: { headers: now.type === 'on', font: now.font } } }
  if (action.startsWith('type-')) { now.type = action.slice(5); return { ok: true, verified: { headers: now.type === 'on', font: now.font } } }
  now.current = action
  return { ok: true, dark: true, samples: [] }
}
const runLive = (state, args) => new Promise((res) => {
  const p = spawn(process.execPath, [auto, ...args], { env: { ...process.env, RESKIN_STATE_DIR: state, SKIN_LOCK_PORT: '47688', RESKIN_LOG: 'off' } })
  let out = ''
  p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d))
  p.on('close', (code) => res({ code, out }))
})

test('end to end: save what is on, put another favourite on, and say so only with proof', async (t) => {
  const claude = claudeProc()
  if (!claude) return t.skip('Claude is not running on this Mac')
  const state = privateState()
  const h = fakeHelper(state, claude, normal)
  try {
    Object.assign(h.now, { current: 'nord', font: null, type: 'on' })
    const save = await runLive(state, ['fav', 'save', '2'])
    assert.equal(save.code, 0, save.out)
    assert.match(save.out, /Favourite 2 saved: nord · Claude's own fonts · project headers on\./)
    assert.deepEqual(readFavs(nodeFs, state).slots[1], { skin: 'nord', look: null, headers: true })
    // Something else goes on; then favourite 2 puts everything back, in order, and the fresh check proves it.
    Object.assign(h.now, { current: 'oled', font: 'plex', type: 'off' })
    const on = await runLive(state, ['fav', '2'])
    assert.equal(on.code, 0, on.out)
    assert.match(on.out, /^FAV: \{"slot":2,"state":"on","helper":"active","skin":"nord"\}$/m)
    assert.match(on.out, /Favourite 2 is on: nord · Claude's own fonts · project headers on\./)
    assert.deepEqual(h.now, { current: 'nord', font: null, type: 'on' })
    assert.equal(readPrefs(nodeFs, state).last, 'nord', 'remembered for the next tick, like any change')
    assert.equal(readPrefs(nodeFs, state).type, true)
    // Claude's own colours: remembered as no skin.
    putFavs(state, { v: 1, slots: [{ skin: 'off', look: null, headers: false }, { skin: 'nord', look: null, headers: true }, null] })
    const off = await runLive(state, ['fav', '1'])
    assert.equal(off.code, 0, off.out)
    assert.deepEqual(readPrefs(nodeFs, state), { last: null, type: false, font: null })
    Object.assign(h.now, { current: 'oled', font: null, type: 'off' })
    // Unsavable: the colours on now are not a built-in skin.
    h.now.current = 'unknown'
    const no = await runLive(state, ['fav', 'save', '1'])
    assert.equal(no.code, 5)
    assert.match(no.out, /not one of Reskin's built-in skins/)
    assert.deepEqual(readFavs(nodeFs, state).slots[0], { skin: 'off', look: null, headers: false }, 'a refused save changes nothing')
    assert.doesNotMatch(save.out + on.out + no.out, /READY_TO_TICK/)
  } finally { h.stop(); rmSync(path.dirname(state), { recursive: true, force: true }) }
})

test('end to end: a step that fails says "only partly", never "is on"', async (t) => {
  const claude = claudeProc()
  if (!claude) return t.skip('Claude is not running on this Mac')
  const state = privateState()
  const h = fakeHelper(state, claude, (action, now) => (action === 'font-off' ? { ok: false, errors: ['the font sheet would not come off'], verified: { headers: false, font: now.font } } : normal(action, now)))
  try {
    putFavs(state, { v: 1, slots: [{ skin: 'nord', look: null, headers: true }, null, null] })
    Object.assign(h.now, { current: 'oled', font: 'plex', type: 'off' })
    const r = await runLive(state, ['fav', '1'])
    assert.equal(r.code, 1, r.out)
    assert.match(r.out, /^FAV: \{"slot":1,"state":"partial","helper":"active","skin":"nord"\}$/m)
    assert.match(r.out, /Favourite 1 only partly went on: skin done, fonts failed, headers not tried\./)
    assert.doesNotMatch(r.out, /Favourite 1 is on/)
    assert.equal(h.now.type, 'off', 'the headers were not tried')
  } finally { h.stop(); rmSync(path.dirname(state), { recursive: true, force: true }) }
})

// 3 Dec 2026: an answer whose page read failed proves nothing, even when its stored fields match.
test('a check answer that is not ok, or read no page, neither saves nor proves a favourite', () => {
  const f = { skin: 'oled', look: null, headers: true }
  const good = check({ current: 'oled', font: null, type: 'on' })
  assert.ok(favFromCheck(good, { isPreset: () => true, provenSkin: shows }).fav)
  assert.equal(favMatches(f, good, P), true)
  for (const [why, bad] of [['not ok', { ...good, ok: false }], ['no sample', { ...good, sample: undefined }], ['unstable', { ...good, sample: { stable: false, pages: [{}] } }],
    ['no pages', { ...good, sample: { stable: true, pages: [] } }], ['a page error', { ...good, sample: { stable: true, pages: [{ error: 'x' }] } }]]) {
    assert.match(favFromCheck(bad, { isPreset: () => true, provenSkin: shows }).why ?? '', /could not be proven/, why)
    assert.equal(favMatches(f, bad, P), false, why)
  }
})

// 3 Dec 2026: a stored name the pages do not prove (a failed insert left the requested name) saves nothing, proves nothing.
test('the skin must be proven showing, not only stored', () => {
  const f = { skin: 'nord', look: null, headers: false }
  const a = check({ current: 'nord', font: null, type: 'off' })
  const oldColours = { provenSkin: () => 'unknown' }
  assert.match(favFromCheck(a, { isPreset, ...oldColours }).why ?? '', /could not be proven to be nord/)
  assert.equal(favMatches(f, a, oldColours), false)
  assert.match(favFromCheck(a, { isPreset }).why ?? '', /could not be proven/, 'no proof rule given: never a save')
  assert.equal(favMatches(f, a), false, 'no proof rule given: never a match')
  assert.equal(favMatches(f, a, P), true)
})

// 3 Dec 2026: the page sample must not contradict the fonts or headers the helper reports.
test('round 4: fonts without the shared marker, and headers at the wrong size, prove nothing', () => {
  const fontNoMarker = check({ current: 'nord', font: LOOK, type: 'off', sample: { stable: true, pages: [{ scheme: 'dark', typeMarker: false }] } })
  assert.match(favFromCheck(fontNoMarker, { isPreset, ...P }).why ?? '', /does not match the fonts/)
  assert.equal(favMatches({ skin: 'nord', look: LOOK, headers: false }, fontNoMarker, P), false)
  const small = check({ current: 'nord', font: null, type: 'on', sample: { stable: true, pages: [{ scheme: 'dark', typeMarker: true, look: { header: { family: 'x', size: 12, line: 16, weight: 400 } } }] } })
  assert.match(favFromCheck(small, { isPreset, ...P }).why ?? '', /does not match the project headers/)
  assert.equal(favMatches({ skin: 'nord', look: null, headers: true }, small, P), false)
  const quietEmph = check({ current: 'nord', font: null, type: 'on', sample: { stable: true, pages: [{ scheme: 'dark', typeMarker: true, look: { header: { size: 14, weight: 400 }, headerEmph: { size: 14, weight: 400 } } }] } })
  assert.equal(favMatches({ skin: 'nord', look: null, headers: true }, quietEmph, P), false)
  const right = check({ current: 'nord', font: null, type: 'on', sample: { stable: true, pages: [{ scheme: 'dark', typeMarker: true, look: { header: { size: 14, weight: 400 }, headerEmph: { size: 14, weight: 500 } } }] } })
  assert.equal(favMatches({ skin: 'nord', look: null, headers: true }, right, P), true)
})

test('round 5: one weight rule for active headers, and an unreadable marker proves nothing', () => {
  const W = 'headers.weight.400'
  const ok = check({ current: 'nord', font: W, type: 'on', sample: { stable: true, pages: [{ scheme: 'dark', typeMarker: true, look: { header: { size: 14, weight: 400 }, headerEmph: { size: 14, weight: 600 } } }] } })
  assert.equal(pageContradiction(ok), null)
  assert.equal(favMatches({ skin: 'nord', look: W, headers: true }, ok, P), true)
  const noRead = check({ current: 'nord', font: null, type: 'on', sample: { stable: true, pages: [{ scheme: 'dark' }] } })
  assert.notEqual(pageContradiction(noRead), null)
  assert.equal(favMatches({ skin: 'nord', look: null, headers: true }, noRead, P), false)
})

test('a page that contradicts the reported headers or fonts saves and proves nothing', () => {
  const f = { skin: 'nord', look: null, headers: true }
  const noMarker = check({ current: 'nord', font: null, type: 'on', sample: { stable: true, pages: [{ scheme: 'dark', typeMarker: false }] } })
  assert.match(favFromCheck(noMarker, { isPreset, ...P }).why ?? '', /does not match the project headers/)
  assert.equal(favMatches(f, noMarker, P), false)
  const wrongFont = check({ current: 'nord', font: LOOK, type: 'off', sample: { stable: true, pages: [{ scheme: 'dark', typeMarker: true, look: { paragraph: { family: 'Arial', size: 15, line: 22, weight: 400 } } }] } })
  assert.match(favFromCheck(wrongFont, { isPreset, ...P }).why ?? '', /does not match the fonts/)
  assert.equal(favMatches({ skin: 'nord', look: LOOK, headers: false }, wrongFont, P), false)
})
