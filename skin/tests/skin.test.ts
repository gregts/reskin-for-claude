import { describe, expect, mock, test } from 'claude-code/testing'
import type { On, Plugin, RenderElement } from 'claude-code'

import { FONT_LABELS, FONT_WEIGHTS, SECTIONS, shortStatus, allPicks, defaultPicks, lookInfoOf, lookSummary, noLookText, picksOf, resultLineOf, setArgs, sizeOptions, weightOptions, withFont, fontOptions } from '../hooks/fonts'
import { retiredText, skinAlias, BOTH_ON, CUSTOM_LIGHT_ONLY, lightEnabled } from '../hooks/logic'
import { chipsOf } from '../hooks/band'
import { ABOUT, CARD, DEV_MODE, TIME_UP, START_DONE, START_FACTS, cardFacts, cardParagraph, planOf, startResult, startStatus, startSummary, countdownSvg, displayName, listText, modeOf, nodeCandidates, nodeMajorOk, noHelper, parse, skinSuggestions, oneClickOf, fontsOf, FONT_NAMES, argumentHintOf, summary, toolDirCandidates } from '../hooks/logic'

const EM = String.fromCharCode(8212)

describe('parse', () => {
  test('empty and list show the list; status, off and remove are their own commands', () => {
    expect(parse('')).toEqual({ kind: 'list' })
    expect(parse(' LIST ')).toEqual({ kind: 'list' })
    expect(parse('status')).toEqual({ kind: 'status' })
    expect(parse('check')).toEqual({ kind: 'check' })
    expect(parse('check --tick').kind).toBe('bad')
    expect(parse('about')).toEqual({ kind: 'about' })
    expect(parse('about --tick').kind).toBe('bad')
    expect(parse('off')).toEqual({ kind: 'off', via: 'auto' })
    expect(parse('remove')).toEqual({ kind: 'remove', via: 'auto' })
    expect(parse('remove --tick')).toEqual({ kind: 'remove', via: 'tick' })
  })
  test('a plain preset name applies, through the helper or a tick; flags choose the way', () => {
    expect(parse('Catppuccin-Latte')).toEqual({ kind: 'apply', name: 'catppuccin-latte', via: 'auto' })
    expect(parse('nord --tick')).toEqual({ kind: 'apply', name: 'nord', via: 'tick' })
    expect(parse('--one-click nord')).toEqual({ kind: 'apply', name: 'nord', via: 'one-click' })
  })
  test('type on and type off are their own command; anything else after type is refused', () => {
    expect(parse('type on')).toEqual({ kind: 'type', on: true })
    expect(parse('TYPE OFF')).toEqual({ kind: 'type', on: false })
    for (const bad of ['type', 'type bold', 'type on off', 'type on --one-click', 'type off --tick']) expect(parse(bad).kind).toBe('bad')
  })
  test('anything path-like, odd or doubled is refused', () => {
    for (const bad of ['../x', 'a/b', '..', 'dracula.css', 'a b', '-x', 'x-', 'a--b', '$(rm)', 'a;b', 'nord --force', 'nord --tick --one-click', '--tick', 'status --tick']) {
      expect(parse(bad).kind).toBe('bad')
    }
  })
  test('a tick-only release never suggests --one-click in an error', () => {
    for (const bad of ['nord --force', 'nord --tick --one-click']) {
      const r = parse(bad, false)
      expect(r.kind).toBe('bad')
      expect(r.kind === 'bad' && r.why).toMatch(/--tick/)
      expect(r.kind === 'bad' && /or --one-click|Choose one/.test(r.why)).toBe(false)
      expect(parse(bad).kind === 'bad' && (parse(bad) as { why: string }).why).toMatch(/--one-click/)
    }
  })
})

test('no owner-specific paths: the tool folder and Node are looked up, Node must be 22 or newer', () => {
  expect(toolDirCandidates(undefined, '/x/mods/skin')).toEqual(['/x/mods/skin/skin-tool', '/x/mods/skin-tool'])
  expect(toolDirCandidates('/opt/reskin/', '/x/mods/skin')[0]).toBe('/opt/reskin')
  expect(nodeCandidates(undefined).map(a => a.join(' '))).toEqual(['/opt/homebrew/bin/node', '/usr/local/bin/node', '/usr/bin/env node'])
  expect(nodeCandidates('/my/node')[0]).toEqual(['/my/node'])
  expect(nodeMajorOk('v22.0.0\n')).toBe(true)
  expect(nodeMajorOk('v26.10.0')).toBe(true)
  expect(nodeMajorOk('v21.9.0')).toBe(false)
  expect(nodeMajorOk('garbage')).toBe(false)
})

test('the list leaves out empty one-mode groups (17 Oct: every shipped skin has both halves)', () => {
  const t = listText([{ name: 'nord', mode: 'auto' }, { name: 'vs', mode: 'auto' }], 'light')
  expect(t).toContain('Light and dark (follow Claude\'s Appearance): nord, vs')
  expect(t).not.toContain('Dark only')
  expect(t).not.toContain('Light only')
  expect(t).not.toContain('dark-only or light-only')
})

test('A1: the Developer Mode first step shows in the list, /skin about, the card and the time-out line', () => {
  const t = listText([{ name: 'nord', mode: 'auto' }], 'dark')
  expect(t).toContain(DEV_MODE)
  expect(ABOUT).toContain(DEV_MODE)
  for (const s of [DEV_MODE, CARD.devMode, TIME_UP]) expect(s).toContain('Help › Troubleshooting › Enable Developer Mode')
  expect(TIME_UP).toContain('Do not click the menu item now; if you already did, quit and reopen Claude.')
  expect(CARD.devMode).toContain('Claude restarts')
})

test('the lean card (5 Dec 2026): Developer Mode says to run the command again, time-up warns, nothing changed, no em dash', () => {
  expect(CARD.devMode).toBe('No Developer menu? Turn on Help › Troubleshooting › Enable Developer Mode (Claude restarts), then run your command again.')
  expect(CARD.timeUp).toBe('Time is up. Do not click the menu now. Run your command again.')
  expect(CARD.applyingRemove).toBe('Got it. Removing the skin now.')
  expect(TIME_UP).toMatch(/^Time is up and nothing was changed\./)
  expect(ABOUT).toContain('After updating Reskin, follow the release notes. When they say to quit and reopen Claude')
  expect(ABOUT).not.toMatch(/keyboard shortcut/i)
  for (const s of Object.values(CARD)) expect(s).not.toContain('\u2014')
})

test('A2: an unread Mac appearance is said plainly, never guessed as light', () => {
  const t = listText([{ name: 'nord', mode: 'auto' }], 'unknown')
  expect(t).toContain('I could not read your Mac\'s appearance')
  expect(t).not.toContain('Your Mac is in')
  expect(listText([{ name: 'nord', mode: 'auto' }], 'light')).toContain('Your Mac is in light mode')
})

test('modeOf reads the colour scheme and nothing else', () => {
  expect(modeOf('@media (prefers-color-scheme: dark) { }')).toBe('dark')
  expect(modeOf('@media (prefers-color-scheme:light){}')).toBe('light')
  expect(modeOf('body {}')).toBe('unknown')
  expect(modeOf('@media (prefers-color-scheme: dark) { } @media (prefers-color-scheme: light) { }')).toBe('auto')
  expect(modeOf('@media (prefers-color-scheme: dark) { } @media (prefers-color-scheme: dark) { }')).toBe('unknown')
})

test('the list names the three groups and how switching works', () => {
  const t = listText([{ name: 'dracula', mode: 'dark' }, { name: 'one-light', mode: 'light' }, { name: 'one-auto', mode: 'auto' }], 'dark')
  expect(t).toContain('Dark only: dracula')
  expect(t).toContain('later switches need none')
  expect(t).not.toContain('Quit Chrome first')
  expect(t).not.toContain(EM)
})

describe('summary', () => {
  test('success shows the three report lines', () => {
    const out = 'sampled colour checks: 5 of 5 passed (0 unknown)\ndebugger: confirmed closed\nhelper: active until Claude quits\nPORT_STATE: closed\nRESULT: ok\n'
    expect(summary('dracula', 0, out, '')).toBe('Skin dracula applied.\nsampled colour checks: 5 of 5 passed (0 unknown)\ndebugger: confirmed closed\nhelper: active until Claude quits')
  })
  test('a switch answer keeps its own headline', () => {
    const out = 'Skin nord applied by the colour helper.\nsampled colour checks: 4 of 5 passed (1 unknown)\ndebugger: not used (switching needs no port)\nhelper: active until Claude quits\nPORT_STATE: closed\nRESULT: ok'
    const t = summary('nord', 0, out, '')
    expect(t.startsWith('Skin nord applied by the colour helper.')).toBe(true)
    expect(t).toContain('1 unknown')
  })
  test('switch unconfirmed is a failure that says what to do, never a silent tick', () => {
    const out = 'switch unconfirmed: the colour helper did not answer within 2 s. Nothing else was tried (no tick, no port).\nIf the colours did not change, apply with a new tick: /skin nord --tick\nPORT_STATE: closed\nRESULT: failed'
    const t = summary('nord', 1, out, '')
    expect(t).toContain('switch unconfirmed')
    expect(t).toContain('/skin nord --tick')
  })
  test('a refusal says so and shows why', () => {
    const t = summary('dracula', 5, 'PORT_STATE: closed\nRESULT: refused', 'The debugger port is already open. Nothing was changed.')
    expect(t).toContain('Not started.')
    expect(t).toContain('The debugger port is already open')
    expect(t).not.toContain('NOT CONFIRMED CLOSED')
  })
  test('an open or unknown port is never hidden, and machine lines never leak', () => {
    const t = summary('nord', 3, 'READY_TO_TICK\nSAMPLES: {}\nHELPER: active x\ndebugger: NOT confirmed closed (unknown). Fix: quit and reopen Claude\nPORT_STATE: unknown\nRESULT: failed', '')
    expect(t).toContain('exit 3')
    expect(t).toContain('THE DEBUGGER PORT IS NOT CONFIRMED CLOSED (unknown)')
    expect(t).toContain('debugger: NOT confirmed closed')
    expect(t).not.toContain('READY_TO_TICK')
    expect(t).not.toContain('SAMPLES:')
  })
  test('no helper is recognised', () => {
    expect(noHelper('No colour helper is running in this Claude (no helper session), so nothing was changed.')).toBe(true)
    expect(noHelper('Could not tell whether a colour helper is running')).toBe(false)
  })
})

// ---- the command end to end, with a fake file system, fake runs and a fake streamed run ----
const TOOL = '/tool'
// Every helper verb the mod starts waits for the run lock (band, 5 Nov 2026); tests that only look at the verb drop it.
const bare = (a: readonly string[]) => a.filter(x => x !== '--lock-wait=20000')
const FAVS_EMPTY = 'FAVS: {"helper":"active","slots":[null,null,null]}'
type Answers = { logs?: string[]; presetFiles?: string[]; css?: (path: string) => string | undefined; listLater?: (path: string) => Promise<void> | undefined; runLater?: (argv: readonly string[]) => Promise<void> | undefined; slowSwitch?: () => AsyncGenerator<{ stream: 'stdout' | 'stderr'; text: string }, void>; store?: Record<string, unknown>; raw?: (readonly string[])[]; later?: (argv: readonly string[]) => Promise<void> | undefined; look?: (argv: readonly string[]) => [number, string] | Promise<[number, string]>; fav?: (argv: readonly string[]) => [number, string] | Promise<[number, string]>; registerThrows?: boolean; defaults?: [number, string, string]; switch?: [number, string]; status?: [number, string]; check?: [number, string]; type?: [number, string]; tick?: string[]; tickCode?: number; spawn?: (argv: readonly string[], signal: AbortSignal) => AsyncGenerator<{ stream: 'stdout' | 'stderr'; text: string }, { value: { code: number | null; signal: string | null } }> }
function world(on: On, a: Answers = {}) {
  mock.store(on, a.store)
  const runs: (readonly string[])[] = []
  const spawns: (readonly string[])[] = []
  const toasts: string[] = []
  const statuses: (string | undefined)[] = []
  const lists: string[] = []
  on('command.register', ($, e) => { if (a.registerThrows) throw new Error('command /skin is already registered'); return { value: { command: e.name } } })
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  on('ui.toast', ($, e) => { toasts.push(e.text); return { value: undefined } })
  on('ui.status', ($, e) => { statuses.push(e.text); return { value: undefined } })
  on('ui.render', () => ({ type: 'engine', ref: 0 }) as RenderElement)
  on('fs.list', async ($, e) => {
    await a.listLater?.(e.path)
    lists.push(e.path)
    if (e.path === TOOL) return { value: [{ name: 'skin-auto.mjs', kind: 'file', size: 1, mtimeMs: 0, isLink: false }, { name: 'presets', kind: 'dir', size: 1, mtimeMs: 0, isLink: false }] }
    if (e.path === `${TOOL}/presets` && a.presetFiles) return { value: a.presetFiles.map(name => ({ name, kind: 'file', size: 1, mtimeMs: 0, isLink: false })) }
    if (e.path === `${TOOL}/presets`) return { value: [
      { name: 'dracula.css', kind: 'file', size: 1, mtimeMs: 0, isLink: false },
      { name: 'one-light.css', kind: 'file', size: 1, mtimeMs: 0, isLink: false },
      { name: 'notes.txt', kind: 'file', size: 1, mtimeMs: 0, isLink: false },
    ] }
    throw new Error('no such folder')
  })
  on('fs.read', ($, e) => ({ value: a.css?.(e.path) ?? (e.path.includes('light') ? '@media (prefers-color-scheme: light) {}' : '@media (prefers-color-scheme: dark) {}') }))
  const ok = (exitCode: number, stdout: string) => ({ value: { exitCode, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } })
  on('process.run', async ($, e) => {
    await a.runLater?.(e.argv)
    runs.push(bare(e.argv))
    if (e.argv[0] === '/bin/sh' && a.logs) { a.logs.push(String((e as { init?: { stdin?: unknown } }).init?.stdin ?? '')); return ok(0, '') }
    if (e.argv[0] === '/usr/bin/defaults') return a.defaults ? { value: { exitCode: a.defaults[0], stdout: a.defaults[1], stderr: a.defaults[2], isStdoutTruncated: false, isStderrTruncated: false } } : ok(0, 'Dark\n')
    if (e.argv.at(-1) === '--version') return e.argv[0] === '/opt/homebrew/bin/node' ? ok(0, 'v26.1.0\n') : ok(1, '')
    if (e.argv[2] === 'switch') return ok(...(a.switch ?? [0, 'Skin x applied by the colour helper.\nPORT_STATE: closed\nRESULT: ok']))
    if (e.argv[2] === 'status') return ok(...(a.status ?? [0, 'helper: none (no helper session)\nlast skin: dracula\nReapply dracula? Run: /skin dracula\nPORT_STATE: closed\nRESULT: ok']))
    return ok(9, 'unexpected')
  })
  on('process.spawn', async function* ($, e, next) {
    a.raw?.push(e.argv)
    await a.later?.(e.argv)
    // Quick runs (switch, status) are streamed too since 0.6.0; they count as runs here, tick runs as spawns.
    if (e.argv[2] === 'type') {
      runs.push(bare(e.argv))
      const [code, text] = a.type ?? [0, 'Type on: project headers with activity colours. It stays through skin changes and /skin off; /skin type off or /skin remove takes it off. Fonts stay on: IBM Plex Sans and Inter Tight.\n(as the colour helper reports; no debugger checked it)\ndebugger: not used (switching needs no port)\nhelper: active until Claude quits (Claude 4.4212.0)\nPORT_STATE: closed\nRESULT: ok']
      if (text) yield { stream: 'stdout', text }
      return { value: { code, signal: null } }
    }
    if (e.argv[2] === 'look') {
      runs.push(bare(e.argv))
      const [code, text] = a.look ? await a.look(e.argv) : [9, 'unexpected']
      if (text) yield { stream: 'stdout', text }
      return { value: { code, signal: null } }
    }
    // Favourites (22 Nov 2026): a quick run like look; by default three empty slots.
    if (e.argv[2] === 'fav') {
      runs.push(bare(e.argv))
      const [code, text] = a.fav ? await a.fav(e.argv) : [0, `${FAVS_EMPTY}\nfavourite 1: empty\nPORT_STATE: closed\nRESULT: ok`]
      if (text) yield { stream: 'stdout', text }
      return { value: { code, signal: null } }
    }
    if (e.argv[2] === 'check') {
      runs.push(bare(e.argv))
      const [code, text] = a.check ?? [0, 'health: pass (skin dracula shows its own colours in every place checked)\nchecked: dark mode only (the light half is checked when Claude shows light)\n(as the colour helper reports; no debugger checked it)\ndebugger: not used (the check needs no port)\nhelper: active until Claude quits (Claude 2.42304.0)\nPORT_STATE: closed\nRESULT: ok']
      if (text) yield { stream: 'stdout', text }
      return { value: { code, signal: null } }
    }
    if (e.argv[2] === 'switch' && a.slowSwitch) { runs.push(bare(e.argv)); yield* a.slowSwitch(); return { value: { code: 0, signal: null } } }
    if (e.argv[2] === 'switch' || e.argv[2] === 'status') {
      runs.push(bare(e.argv))
      const [code, text] = e.argv[2] === 'switch' ? (a.switch ?? [0, 'Skin x applied by the colour helper.\nPORT_STATE: closed\nRESULT: ok']) : (a.status ?? [0, 'helper: none (no helper session)\nlast skin: dracula\nReapply dracula? Run: /skin dracula\nPORT_STATE: closed\nRESULT: ok'])
      yield { stream: 'stdout', text }
      return { value: { code, signal: null } }
    }
    spawns.push(e.argv)
    if (a.spawn) return yield* a.spawn(e.argv, next.signal)
    for (const text of a.tick ?? ['[0.10s] lock taken\n', 'Ready. Before you tick, so nothing surprises you:\n- A "chrome://inspect" tab may open in your Chrome. Just close it.\n- After this, a small colour helper stays inside Claude until you quit Claude.\nNOW: in Claude, click Developer > Enable Main Process Debugger once. You have 60 seconds.\n', 'READY_TO_TICK\n', '[3.00s] debugger port seen: stop clicking\n', 'sampled colour checks: 5 of 5 passed (0 unknown)\ndebugger: confirmed closed\nhelper: active until Claude quits\nPORT_STATE: closed\nRESULT: ok\n']) {
      yield { stream: 'stdout', text }
    }
    return { value: { code: a.tickCode ?? 0, signal: null } }
  })
  return { runs, spawns, toasts, statuses, lists }
}
const cmd = (args: string) => ({ command: 'skin', args, origin: { kind: 'composer' as const }, presentation: { isFullscreen: false, columns: 100 } })
const OPTS = { options: { toolDir: TOOL } }
const BAND = { component: 'AbovePrompt', props: { hasSurvey: false, isWorking: false, maxRows: 20, bodyColumns: 100, scroll: { offset: 0, bodyRows: 20 }, view: {} } } as const
const tool = (runs: (readonly string[])[]) => runs.filter(a => a.includes(`${TOOL}/skin-auto.mjs`))

test('another plugin already owns /skin: the session still starts and a status line says so', OPTS, async ($, on) => {
  const w = world(on, { registerThrows: true })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  expect(w.statuses).toContain('Reskin: /skin is taken by another plugin. Disable one of them to use Reskin.')
})

test('/skin dracula switches through the helper when one runs: no tick, no streamed run', OPTS, async ($, on) => {
  const w = world(on)
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  const r = await $.command.run(cmd('dracula'))
  expect(r.text).toBe('Skin x applied by the colour helper.')
  expect(tool(w.runs).map(a => a.slice(2))).toEqual([['switch', 'dracula']])
  expect(w.spawns).toHaveLength(0)
  expect(tool(w.runs)[0]![0]).toBe('/opt/homebrew/bin/node') // the Node that answered 22+
})

test('/skin dracula with no helper asks for one tick, shows the prompt the moment the tool is ready, then clears it', OPTS, async ($, on) => {
  const w = world(on, { switch: [5, 'No colour helper is running in this Claude (no helper session), so nothing was changed.\nPORT_STATE: closed\nRESULT: refused'] })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  const r = await $.command.run(cmd('dracula'))
  expect(w.spawns.map(a => a.slice(2))).toEqual([['tick', 'dracula']])
  // The card above the prompt replaced the long tick toast.
  expect(w.toasts.some(t => t.includes('Enable Main Process Debugger'))).toBe(false)
  expect(w.statuses.at(-1)).toBe(undefined) // cleared at the end
  expect(r.text).toContain('Skin dracula applied.')
  expect(r.text).toContain('helper: active until Claude quits')
})

test('/skin custom is a Reskin light feature: never read as a skin, no tool run, says so plainly', OPTS, async ($, on) => {
  const w = world(on)
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  const r = await $.command.run(cmd('custom bg #ffffff fg #111111'))
  expect(r.text).toBe(CUSTOM_LIGHT_ONLY)
  expect(tool(w.runs)).toHaveLength(0)
  expect(w.spawns).toHaveLength(0)
  expect(parse('customs').kind === 'apply').toBe(true) // only the exact word
})

test('one flavour at a time: Reskin light enabled too means every answer says so, and nothing is passed on', OPTS, async ($, on) => {
  const w = world(on)
  on('settings.read', () => ({ value: { enabledPlugins: { 'reskin-light@reskin-for-claude': true, 'skin@reskin-for-claude': true } } }))
  let passed = 0
  on('command.run', () => { passed++; return { text: 'light answered' } })
  mock.clock(on)
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  const r = await $.command.run(cmd('about'))
  expect(String(r.text).startsWith(BOTH_ON + '\n')).toBe(true)
  expect(String((await $.command.run(cmd('custom'))).text)).toBe(BOTH_ON + '\n' + CUSTOM_LIGHT_ONLY)
  expect(passed).toBe(0)
  expect(w.spawns).toHaveLength(0)
  expect(String((await $.command.run(cmd('band nonsense'))).text).startsWith(BOTH_ON + '\n')).toBe(true)
  // The band shows the line first, above its tabs.
  expect(String((await $.command.run(cmd('band on'))).text).startsWith(BOTH_ON + '\n')).toBe(true)
  const ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  const all = await ui.findAll({})
  const warn = all.findIndex(x => x.type === 'Text' && x.text === BOTH_ON)
  const tabs = all.findIndex(x => x.type === 'Button' && x.props.label === 'Skins')
  expect(warn >= 0 && tabs > warn).toBe(true) // first, above the tabs
  expect(await ui.find({ key: 'skin-custom-open' } as any)).toBeUndefined()
  expect(await ui.find({ type: 'Button', text: 'Custom' })).toBeUndefined()
  await ui.unmount()
  // Band off, a row still open (the fonts row): the line still shows first.
  await $.command.run(cmd('band off'))
  await $.command.run(cmd('fonts'))
  const row = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  const rowAll = await row.findAll({})
  expect(rowAll.length > 0).toBe(true)
  expect(rowAll.findIndex(x => x.type === 'Text' && x.text === BOTH_ON)).toBe(0 + rowAll.findIndex(x => x.type === 'Text'))
  await row.unmount()
  expect(lightEnabled({ 'reskin-light@reskin-for-claude': true })).toBe(true)
  expect(lightEnabled({ 'reskin-light@reskin-for-claude': ['2.3.1'] })).toBe(true)
  expect(lightEnabled({ 'reskin-light@reskin-for-claude': false, 'skin@reskin-for-claude': true })).toBe(false)
  expect(lightEnabled(undefined)).toBe(false)
})

test('a switch that could not tell about the helper never falls back to a tick', OPTS, async ($, on) => {
  const w = world(on, { switch: [5, 'Could not tell whether a colour helper is running (session.json not private (mode 600)). Nothing was changed.\nPORT_STATE: closed\nRESULT: refused'] })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  const r = await $.command.run(cmd('dracula'))
  expect(w.spawns).toHaveLength(0)
  expect(r.text).toContain('Could not tell')
})

test('switch unconfirmed never falls back to a tick', OPTS, async ($, on) => {
  const w = world(on, { switch: [1, 'switch unconfirmed: the colour helper did not answer within 2 s.\nPORT_STATE: closed\nRESULT: failed'] })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  const r = await $.command.run(cmd('dracula'))
  expect(w.spawns).toHaveLength(0)
  expect(r.text).toContain('switch unconfirmed')
})

test('--tick and --one-click choose the way; off and remove go through the helper unless --tick', OPTS, async ($, on) => {
  const w = world(on)
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  await $.command.run(cmd('dracula --tick'))
  await $.command.run(cmd('dracula --one-click'))
  await $.command.run(cmd('off'))
  await $.command.run(cmd('remove'))
  await $.command.run(cmd('remove --tick'))
  expect(w.spawns.map(a => a.slice(2))).toEqual([['tick', 'dracula'], ['one-click', 'dracula'], ['tick', 'remove']])
  expect(tool(w.runs).map(a => a.slice(2))).toEqual([['switch', 'off'], ['switch', 'remove']])
})

test('a bad or unknown name never reaches the tool', OPTS, async ($, on) => {
  const w = world(on)
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  expect((await $.command.run(cmd('../../etc/passwd'))).text).toContain('only letters')
  expect((await $.command.run(cmd('notes'))).text).toContain('No skin called notes')
  expect(tool(w.runs)).toHaveLength(0)
  expect(w.spawns).toHaveLength(0)
})

test('/skin lists the groups with the helper line and the reapply offer; /skin status shows the tool answer', OPTS, async ($, on) => {
  world(on)
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  const list = (await $.command.run(cmd(''))).text ?? ''
  expect(list).toContain('Dark only: dracula')
  expect(list).toContain('helper: none')
  expect(list).toContain('Reapply dracula?')
  const st = (await $.command.run(cmd('status'))).text ?? ''
  expect(st).toContain('last skin: dracula')
  expect(st).not.toContain('PORT_STATE')
})

test('/skin check shows the tool\'s own report, never an apply headline; a silent tool says the check did not finish', OPTS, async ($, on) => {
  const w = world(on)
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  const ok = (await $.command.run(cmd('check'))).text ?? ''
  expect(tool(w.runs).at(-1)).toEqual([...tool(w.runs).at(-1)!.slice(0, -1), 'check'])
  expect(ok.split('\n')[0]).toBe('health: pass (skin dracula shows its own colours in every place checked)')
  expect(ok).toContain('debugger: not used (the check needs no port)')
  expect(ok).not.toMatch(/applied|removed|PORT_STATE|RESULT/)
  expect(w.spawns).toHaveLength(0)
})

test('/skin type on runs the tool\'s type verb through the helper and shows its report; no tick', OPTS, async ($, on) => {
  const w = world(on)
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  const t = (await $.command.run(cmd('type on'))).text ?? ''
  expect(tool(w.runs).at(-1)!.slice(-2)).toEqual(['type', 'on'])
  expect(t.split('\n')[0]).toMatch(/^Type on: project headers with activity colours/)
  expect(t).not.toMatch(/PORT_STATE|RESULT/)
  expect(w.spawns).toHaveLength(0)
})

test('/skin check with no output from the tool: a plain "did not finish", not "Skin check applied"', OPTS, async ($, on) => {
  world(on, { check: [1, ''] })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  const t = (await $.command.run(cmd('check'))).text ?? ''
  expect(t).toMatch(/^The check did not finish \(exit 1\)/)
  expect(t).not.toMatch(/applied/)
})

test('no tool folder found: says how to set it, runs nothing', async ($, on) => {
  const w = world(on)
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  const r = await $.command.run(cmd('dracula'))
  expect(r.text).toContain('toolDir')
  expect(tool(w.runs)).toHaveLength(0)
})

test('the tick prompt and disclosure show while the run is still waiting, not after it ends', OPTS, async ($, on) => {
  let finish = () => {}
  const held = new Promise<void>(r => { finish = r })
  const w = world(on, { switch: [5, 'No colour helper is running in this Claude (no helper session), so nothing was changed.\nPORT_STATE: closed\nRESULT: refused'], spawn: async function* () {
    yield { stream: 'stdout', text: 'Ready. Before you tick, so nothing surprises you:\n- After this, a small colour helper stays inside Claude until you quit Claude.\nNOW: in Claude, click Developer > Enable Main Process Debugger once.\nREADY_TO_TICK\n' }
    await held
    yield { stream: 'stdout', text: 'debugger: confirmed closed\nPORT_STATE: closed\nRESULT: ok\n' }
    return { value: { code: 0, signal: null } }
  } })
  const clock = mock.clock(on)
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  const running = $.command.run(cmd('dracula'))
  await clock.advance(0)
  // Shown mid-run, on both surfaces that draw the band: title, the paragraph with the menu path, the countdown.
  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ plugin: 'skin', surface, ...BAND })
    expect(await ui.find({ type: 'Text', text: 'Reskin · Dracula' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: 'Developer › Enable Main Process Debugger' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /^To enable the skin, click .*A Chrome inspect tab opens and the skin goes on within a second or two\. Close that tab afterwards\./ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /Skins stay until Claude quits or you type \/skin off\./ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /only apps on this Mac/ })).toBeUndefined() // the risk line lives in /skin about
    expect(await ui.find({ type: 'Text', text: /How it works: \/skin about/ })).toBeDefined()
    if (surface === 'terminal') expect(await ui.find({ type: 'Text', text: '60 s' })).toBeDefined()
    await ui.unmount()
  }
  await clock.advance(5_000)
  const later = await $.ui.mount({ plugin: 'skin', surface: 'terminal', ...BAND })
  expect(await later.find({ type: 'Text', text: '55 s' })).toBeDefined()
  await later.unmount()
  await clock.advance(2_000)
  // The card was drawn, so the line under the prompt never repeats it.
  expect(w.statuses.some(t => t?.includes('Enable Main Process Debugger'))).toBe(false)
  finish()
  const r = await running
  expect(r.text).toContain('Skin dracula applied.')
  expect(w.statuses.at(-1)).toBe(undefined)
  // Gone when the run ends.
  const after = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect(await after.find({ type: 'Text', text: /Reskin/ })).toBeUndefined()
  await after.unmount()
})

test('a run that goes silent is ended at exactly 180 s: the child is told to stop once, the command ends, status cleared', OPTS, async ($, on) => {
  let cancels = 0
  const w = world(on, { switch: [5, 'No colour helper is running in this Claude (no helper session), so nothing was changed.\nPORT_STATE: closed\nRESULT: refused'], spawn: async function* (_argv, signal) {
    yield { stream: 'stdout', text: 'READY_TO_TICK\n' }
    // Silent until the stream is ended from outside, which is how the child is stopped.
    await new Promise<void>(r => signal.addEventListener('abort', () => { cancels++; r() }))
    return { value: { code: null, signal: 'SIGTERM' } }
  } })
  const clock = mock.clock(on)
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  let settled = false
  const running = $.command.run(cmd('dracula')).then(r => { settled = true; return r })
  await clock.advance(0)
  const start = clock.now()
  await clock.set(start + 179_999)
  expect(settled).toBe(false)
  expect(cancels).toBe(0)
  await clock.set(start + 180_000)
  const r = await running
  expect(settled).toBe(true)
  expect(cancels).toBe(1)
  expect(r.text).toContain('exit 4')
  expect(r.text).toContain('Stopped by /skin after 180 s')
  expect(w.statuses.at(-1)).toBe(undefined)
})

test('the card follows the run: the no-Chrome message, the 10 s nudge, then "applying" once the port is seen', OPTS, async ($, on) => {
  let step = () => {}
  let gate = new Promise<void>(r => { step = r })
  const wait = async () => { await gate; gate = new Promise<void>(r => { step = r }) }
  world(on, { switch: [5, 'No colour helper is running in this Claude (no helper session), so nothing was changed.\nPORT_STATE: closed\nRESULT: refused'], spawn: async function* () {
    yield { stream: 'stdout', text: 'Ready. Before you tick, so nothing surprises you:\n- Claude will probably show a small message, "Inspector session is active": click its OK button.\nNOW: click.\nREADY_TO_TICK\n' }
    await wait()
    yield { stream: 'stdout', text: 'No debugger yet. Developer is in the top menu bar.\n' }
    await wait()
    yield { stream: 'stdout', text: '[12.00s] debugger port seen: stop clicking\n' }
    await wait()
    yield { stream: 'stdout', text: 'debugger: confirmed closed\nPORT_STATE: closed\nRESULT: ok\n' }
    return { value: { code: 0, signal: null } }
  } })
  const clock = mock.clock(on)
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  const running = $.command.run(cmd('dracula'))
  await clock.advance(0)
  const look = async (text: string | RegExp) => { const ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND }); const f = await ui.find({ type: 'Text', text }); await ui.unmount(); return f }
  expect(await look(/Claude will probably pause and show a message saying Inspector session is active. Click OK/)).toBeDefined()
  expect(await look(/chrome:\/\/inspect/)).toBeUndefined()
  expect(await look(/Later skins/)).toBeUndefined() // this run's disclosure named no helper
  expect(await look(/Still waiting/)).toBeUndefined()
  expect(await look(/No Developer menu\? Turn on Help › Troubleshooting › Enable Developer Mode \(Claude restarts\), then run your command again/)).toBeDefined() // A1, while waiting
  step(); await clock.advance(0)
  expect(await look(/Still waiting/)).toBeDefined()
  step(); await clock.advance(0)
  expect(await look(/Painting now. Undo any time with \/skin off/)).toBeDefined()
  expect(await look(/Click Developer/)).toBeUndefined()
  expect(await look(/No Developer menu/)).toBeUndefined() // gone once the click came
  step()
  await running
  expect(await look(/Reskin/)).toBeUndefined()
})

test('the card is one full-width paragraph under a title row with the ring and /skin about in the corner', OPTS, async ($, on) => {
  let finish = () => {}
  const done = new Promise<void>(r => { finish = r })
  world(on, { switch: [5, 'No colour helper is running in this Claude (no helper session), so nothing was changed.\nPORT_STATE: closed\nRESULT: refused'], spawn: async function* () {
    yield { stream: 'stdout', text: 'Ready. Before you tick, so nothing surprises you:\n- A "chrome://inspect" tab will open in Chrome. Close it.\nNOW: click.\nREADY_TO_TICK\n' }
    await done
    yield { stream: 'stdout', text: 'debugger: confirmed closed\nPORT_STATE: closed\nRESULT: ok\n' }
    return { value: { code: 0, signal: null } }
  } })
  const clock = mock.clock(on)
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  const running = $.command.run(cmd('dracula'))
  await clock.advance(0)
  const ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect(await ui.find({ key: 'skin-card-halves' })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /^To enable the skin, click Developer › Enable Main Process Debugger in the top menu bar. / }), 'text').toBeDefined()
  const corner = await ui.find({ key: 'skin-card-corner' })
  expect(corner, 'corner').toBeDefined()
  const ring = await ui.find({ type: 'Svg' })
  expect(ring, 'ring').toBeDefined()
  expect(String(ring!.props.source)).toContain('>60</text>')
  await ui.unmount()
  await clock.advance(3_000)
  const later = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect(String((await later.find({ type: 'Svg' }))!.props.source)).toContain('>57</text>')
  await later.unmount()
  finish()
  await running
})

test('the countdown ring empties as time runs out and turns the accent colour for the last 5 s', () => {
  const full = countdownSvg(30, 30).source
  const half = countdownSvg(15, 30).source
  expect(full).toContain('>30</text>')
  expect(half).toContain('>15</text>')
  const dash = (src: string) => Number(/stroke-dasharray="([\d.]+) /.exec(src)?.[1] ?? 0)
  expect(Math.abs(dash(half) - dash(full) / 2)).toBeLessThan(0.1)
  expect(countdownSvg(0, 30).source).not.toContain('stroke-dasharray')
  expect(countdownSvg(4, 30).source).toContain('.n{fill:#d97757}')
  expect(countdownSvg(20, 30).source).not.toContain('.n{fill:#d97757}')
  expect(countdownSvg(12, 30).alt).toBe('12 seconds left to click')
})

test('where no card is drawn, the line under the prompt carries the instruction after 1.5 s, and is cleared at the end', OPTS, async ($, on) => {
  let finish = () => {}
  const held = new Promise<void>(r => { finish = r })
  const w = world(on, { switch: [5, 'No colour helper is running in this Claude (no helper session), so nothing was changed.\nPORT_STATE: closed\nRESULT: refused'], spawn: async function* () {
    yield { stream: 'stdout', text: 'Ready.\nREADY_TO_TICK\n' }
    await held
    yield { stream: 'stdout', text: 'debugger: confirmed closed\nPORT_STATE: closed\nRESULT: ok\n' }
    return { value: { code: 0, signal: null } }
  } })
  const clock = mock.clock(on)
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  const running = $.command.run(cmd('dracula'))
  await clock.advance(1_400)
  expect(w.statuses.some(t => t?.includes('Enable Main Process Debugger'))).toBe(false)
  await clock.advance(200)
  expect(w.statuses.at(-1)).toContain('click Developer > Enable Main Process Debugger once')
  finish()
  await running
  expect(w.statuses.at(-1)).toBe(undefined)
})

test('the card names the right Chrome case, with no "may", from the tool\'s own disclosure', () => {
  expect(cardFacts('- A "chrome://inspect" tab will open in Chrome. Close it.').where).toBe('chrome-running')
  expect(cardFacts('- Chrome will open with a "chrome://inspect" tab. Close it.').where).toBe('chrome-starts')
  expect(cardFacts('- Claude may start your Chrome to show a "chrome://inspect" tab.').where).toBe('chrome-starts') // an older tool
  expect(cardFacts('- Claude will probably show a small message, "Inspector session is active": click its OK button').where).toBe('message')
  for (const where of ['chrome-running', 'chrome-starts', 'message'] as const) {
    for (const skin of ['dracula', 'remove']) {
      const text = cardParagraph({ skin, where }).join(CARD.menu)
      expect(text).not.toMatch(/\bmay\b/)
      expect(text).not.toContain(EM)
    }
  }
  // No Chrome: the debugger stays on until the message is closed, so the card must not say "almost instantly".
  const noChrome = cardParagraph({ skin: 'dracula', where: 'message' }).join('')
  expect(noChrome).toContain('Click OK')
  expect(noChrome).toContain('Reskin then turns the debugger off by itself.')
  expect(noChrome).not.toContain('almost at once')
  expect(noChrome).not.toContain('as soon as')
  expect(noChrome).toContain('Claude will probably pause')
  expect(noChrome).toContain('If a Chrome inspect tab opens instead, close it.') // Chrome not found is the same disclosure
  const removingChrome = cardParagraph({ skin: 'remove', where: 'chrome-running' }).join('')
  expect(removingChrome).toContain('Reskin then turns the debugger off by itself.')
  expect(removingChrome).not.toContain('almost at once')
  expect(cardParagraph({ skin: 'dracula', where: 'chrome-starts' }).join('')).toContain('Chrome starts with an inspect tab')
})

test('/skin about explains the click and its one risk, and runs nothing', OPTS, async ($, on) => {
  const w = world(on)
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  const r = await $.command.run(cmd('about'))
  expect(r.text).toContain('the one built-in way in')
  expect(r.text).toContain('other apps on this Mac could also reach Claude')
  expect(r.text.split('\n').length).toBeGreaterThan(8) // short lines, not one block
  expect(r.text).toContain('Nothing from the internet can')
  expect(r.text).toContain('within 22 seconds')
  expect(r.text).not.toContain('46 seconds')
  expect(r.text).toContain('or a clear warning')
  expect(r.text).toContain('with no click until Claude quits')
  expect(r.text).toContain('changes no Claude files')
  expect(r.text).not.toContain(EM)
  expect(tool(w.runs)).toHaveLength(0)
  expect(w.spawns).toHaveLength(0)
})

test('the card is the signed-off paragraph: enable, menu path, Chrome tab, a second or two, off, stays until quit', () => {
  const [before, after] = cardParagraph({ skin: 'dracula', where: 'chrome-running' })
  expect(`${before}${CARD.menu}${after}`).toBe('To enable the skin, click Developer › Enable Main Process Debugger in the top menu bar. A Chrome inspect tab opens and the skin goes on within a second or two. Close that tab afterwards. Reskin turns the debugger off again almost at once. Skins stay until Claude quits or you type /skin off.')
  const removing = cardParagraph({ skin: 'remove', where: 'chrome-running' }).join(CARD.menu)
  expect(removing).toMatch(/^To remove the skin/)
  expect(removing).not.toContain('Skins stay')
  expect(removing).toContain('the skin comes off. Close that tab afterwards.')
  expect(removing).not.toContain('second or two')
  expect(cardParagraph({ skin: 'remove', where: 'message' }).join('')).not.toContain('second or two')
  // The risk facts moved to /skin about.
  expect(ABOUT).toContain('other apps on this Mac could also reach Claude')
  expect(ABOUT).toContain('stays on until it is closed with OK')
  expect(displayName('tokyo-night-auto')).toBe('Tokyo Night Auto')
  expect(displayName('dracula')).toBe('Dracula')
})

test('a click wait that runs out says so in one short line, and never hides an open port', () => {
  const out = `- After this, a small colour helper stays inside Claude until you quit Claude.
NOW: click Developer > Enable Main Process Debugger once. You have 30 seconds.
No debugger yet. Developer is in the top menu bar, next to Window (not under Help).
debugger: confirmed closed (it never opened)
helper: unchanged (nothing was applied)
WARNING: Time is up (30 s) and nothing was applied. Do not tick now. If you already did, the backup guardian closes the debugger within about 30 s. To try again: run the same command.
PORT_STATE: closed
RESULT: failed`
  expect(summary('dracula', 4, out, '')).toBe(TIME_UP)
  const open = summary('dracula', 4, out.replace('PORT_STATE: closed', 'PORT_STATE: open'), '')
  expect(open.split('\n')[0]).toBe(TIME_UP)
  expect(open).toContain('THE DEBUGGER PORT IS NOT CONFIRMED CLOSED')
  // Any other warning (the second look at the port, a menu tick that may remain) is never dropped on this path.
  const reopened = 'WARNING: the debugger opened again after this run had closed it, most likely from another click on Developer > Enable Main Process Debugger. Do not click that item again; the next /skin run asks when a click is needed.'
  const both = summary('dracula', 4, out.replace('PORT_STATE: closed', `${reopened}\nPORT_STATE: closed`), '')
  expect(both.split('\n')[0]).toBe(TIME_UP)
  expect(both).toContain(reopened)
  expect(both).not.toContain('WARNING: Time is up')
})

describe('typeahead for /skin', () => {
  const SKINS = ['catppuccin', 'classic', 'dracula', 'night-owl', 'tokyo-night']
  const at = (text: string, skins = SKINS) => {
    const start = text.search(/\S+$/)
    return skinSuggestions(text, start, text.length, skins).map(s => s.text)
  }
  test('first letters of a skin name complete it; names that start with them come first', () => {
    expect(at('/skin d')).toEqual(['dracula'])
    expect(at('/skin c')).toEqual(['catppuccin', 'classic', 'check', 'dracula'])
    expect(at('/skin cl')).toEqual(['classic'])
    expect(at('/skin night')).toEqual(['night-owl', 'tokyo-night'])
    expect(at('/SKIN DR')).toEqual(['dracula'])
  })
  test('verbs complete too; a finished word or a stranger gets nothing', () => {
    expect(at('/skin re')).toEqual(['remove'])
    expect(at('/skin st')).toEqual(['status', 'list'])
    expect(at('/skin dracula')).toEqual([])
    expect(at('/skin zzz')).toEqual([])
  })
  test('flags complete after a name or on their own; other commands and later words are left alone', () => {
    expect(at('/skin --o')).toEqual(['--one-click'])
    expect(at('/skin nord --t')).toEqual(['--tick'])
    expect(at('/skins d')).toEqual([])
    expect(at('/other d')).toEqual([])
    expect(at('hello /skin d')).toEqual([])
    expect(at('/skin nord d')).toEqual([])
  })
  test('Never mid-word, never a draft parse() refuses, never a bad file name', () => {
    const mid = (text: string, cursor: number) => {
      const start = text.slice(0, cursor).search(/\S+$/)
      return skinSuggestions(text, start, cursor, SKINS).map(s => s.text)
    }
    expect(mid('/skin dracula', 8)).toEqual([])
    expect(mid('/skin st --tick', 8)).toEqual([])
    expect(mid('/skin d --tick', 7)).toEqual(['dracula'])
    expect(mid('/skin --o --tick nord', 9)).toEqual([])
    expect(at('/skin status --t')).toEqual([])
    expect(at('/skin --t')).toEqual(['--tick'])
    expect(at('/skin b', ['bad name', 'bad--name', 'b..', 'blue'])).toEqual(['blue', 'about'])
  })
  test('at most twelve rows', () => {
    const many = Array.from({ length: 30 }, (_, i) => `a${i}`)
    expect(at('/skin a', many)).toHaveLength(12)
  })
})

test('the hook offers the preset names from the tool folder, and nothing outside /skin', OPTS, async ($, on) => {
  const w = world(on)
  on('prompt.autocomplete', () => ({ suggestions: [] }))
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  const both = await Promise.all([1, 2, 3].map(() => $.prompt.autocomplete({ text: '/skin d', cursor: 7, token: 'd', start: 6 })))
  expect(both.map(x => x.suggestions.map(s => s.text))).toEqual([['dracula'], ['dracula'], ['dracula']])
  expect(w.lists.filter(p => p.endsWith('/presets'))).toHaveLength(1) // three keystrokes at once share one folder read
  const r = await $.prompt.autocomplete({ text: '/skin d', cursor: 7, token: 'd', start: 6 })
  expect(r.suggestions.map(s => s.text)).toEqual(['dracula'])
  const o = await $.prompt.autocomplete({ text: '/skin o', cursor: 7, token: 'o', start: 6 })
  expect(o.suggestions.map(s => s.text)).toEqual(['one-light', 'off', 'remove', 'log', 'about'])
  const none = await $.prompt.autocomplete({ text: 'hi d', cursor: 4, token: 'd', start: 3 })
  expect(none.suggestions).toEqual([])
})

test('A2 end to end: /skin list says light, dark, or that the Mac appearance could not be read (never a guess)', OPTS, async ($, on) => {
  const answers: Answers = {}
  world(on, answers)
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  const said = async (defaults?: [number, string, string]) => {
    answers.defaults = defaults
    return (await $.command.run(cmd('list'))).text ?? ''
  }
  expect(await said()).toContain('Your Mac is in dark mode')
  expect(await said([1, '', 'The domain/default pair of (kCFPreferencesAnyApplication, AppleInterfaceStyle) does not exist'])).toContain('Your Mac is in light mode')
  const odd = await said([9, '', 'something else went wrong'])
  expect(odd).toContain('I could not read your Mac\'s appearance')
  expect(odd).not.toContain('Your Mac is in')
  expect(odd).toContain(DEV_MODE)
})

describe('release switch (tick-only release)', () => {
  test('release.json decides one-click: absent keeps it, present needs "oneClick": true', () => {
    expect(oneClickOf(null)).toBe(true)
    expect(oneClickOf('{ "oneClick": false }')).toBe(false)
    expect(oneClickOf('{}')).toBe(false)
    expect(oneClickOf('not json')).toBe(false)
    expect(oneClickOf('{ "oneClick": true }')).toBe(true)
  })
  test('a tick-only release never offers --one-click, in the typeahead or the hint', () => {
    const t = '/skin nord --'
    expect(skinSuggestions(t, t.length - 2, t.length, ['nord'], false).map(s => s.text)).toEqual(['--tick'])
    expect(skinSuggestions(t, t.length - 2, t.length, ['nord'], true).map(s => s.text)).toContain('--one-click')
    expect(argumentHintOf(false)).not.toContain('one-click')
    expect(argumentHintOf(true)).toContain('--one-click')
  })
})

describe('fonts (3 Nov 2026)', () => {
  test('/skin font takes one name, off or list, and no options; the tool checks the name itself', () => {
    expect(parse('font inter')).toEqual({ kind: 'font', name: 'inter' })
    expect(parse(' FONT Zen-Maru ')).toEqual({ kind: 'font', name: 'zen-maru' })
    expect(parse('font off')).toEqual({ kind: 'font', name: 'off' })
    expect(parse('font list')).toEqual({ kind: 'font', name: 'list' })
    expect(parse('font IBM Plex Sans')).toEqual({ kind: 'font', name: 'ibm-plex-sans' })
    expect(parse('font IBM+Plex+Sans')).toEqual({ kind: 'font', name: 'ibm-plex-sans' })
    for (const bad of ['font', 'font ../x', 'font a.css', 'font off --tick', 'font list --tick', 'font --one-click inter']) expect(parse(bad).kind).toBe('bad')
    expect((parse('font a.css') as { why: string }).why).toContain('commissioner, geist, google-sans, plex, inter-tight')
  })
  test('release.json decides fonts: absent keeps them, present needs "font": true', () => {
    expect(fontsOf(null)).toBe(true)
    expect(fontsOf('{ "oneClick": false }')).toBe(false)
    expect(fontsOf('not json')).toBe(false)
    expect(fontsOf('{ "oneClick": false, "font": true }')).toBe(true)
    expect(argumentHintOf(false, true)).toContain('font <name>|off|list')
    expect(argumentHintOf(false, false)).not.toContain('font')
  })
  test('the list names the font commands only where fonts are shipped; about explains them and the menu override', () => {
    const presets = [{ name: 'nord', mode: 'auto' as const }]
    expect(listText(presets, 'dark', true)).toContain('/skin font list')
    expect(listText(presets, 'dark')).not.toContain('/skin font')
    expect(ABOUT).toContain('/skin font <name>')
    expect(ABOUT).toContain("Claude's own font menu has no effect")
    expect(ABOUT.includes(String.fromCharCode(8212))).toBe(false)
  })
  test('typeahead after font offers font names, off and list where fonts are shipped, never skin names', () => {
    const at = (draft: string, fonts = true) => skinSuggestions(draft, draft.lastIndexOf(' ') + 1, draft.length, ['nord', 'noir'], false, fonts).map(r => r.text)
    expect(at('/skin font n')).toEqual(['noto', 'commissioner', 'google-sans', 'inter-tight', 'jetbrains', 'zen-maru'])
    expect(at('/skin font goo')).toEqual(['google-sans'])
    expect(at('/skin font l')).toEqual(['lato', 'literata', 'list', 'google-sans', 'plex'])
    expect(at('/skin font o')).toEqual(['off', 'commissioner', 'google-sans', 'lato', 'noto', 'roboto'])
    expect(at('/skin font n', false)).toEqual([])
    expect(at('/skin font noto')).toEqual([])
    expect(FONT_NAMES.length).toBe(11)
    expect(at('/skin font j')).toEqual(['jetbrains'])
    expect(at('/skin font a')).toEqual(['google-sans', 'jetbrains', 'lato', 'literata', 'zen-maru'])
  })
  test('the restore line after a tick always shows, whether it worked, partly worked or got no answer', () => {
    const base = 'sampled colour checks: 5 of 5 passed (0 unknown)\ndebugger: confirmed closed\nhelper: active until Claude quits\nPORT_STATE: closed\nRESULT: ok\n'
    for (const r of ['restore: brought back the project headers and the font inter (no second tick; as the colour helper reports)', 'restore: could not bring back the font inter (no answer yet; it may still finish, /skin check shows what is on): the skin itself is on. Run /skin type on or /skin font <name> to try again.']) {
      expect(summary('nord', 0, `${r}\n${base}`, '')).toContain(r)
    }
  })
})


describe('the one-line command (3 Nov 2026)', () => {
  test('a skin with parts, or font and type together, is one line; single parts keep their own kinds', () => {
    expect(parse('dracula font plex type on')).toEqual({ kind: 'set', skin: 'dracula', words: ['dracula', 'font', 'plex', 'type', 'on'], font: 'plex', type: true, via: 'auto' })
    expect(parse('dracula type off font IBM Plex Sans')).toEqual({ kind: 'set', skin: 'dracula', words: ['dracula', 'type', 'off', 'font', 'ibm', 'plex', 'sans'], font: 'ibm-plex-sans', type: false, via: 'auto' })
    expect(parse('font off type off')).toEqual({ kind: 'set', skin: null, words: ['font', 'off', 'type', 'off'], font: 'off', type: false, via: 'auto' })
    expect(parse('nord type on --tick')).toEqual({ kind: 'set', skin: 'nord', words: ['nord', 'type', 'on'], type: true, via: 'tick' })
    expect(parse('off font off')).toEqual({ kind: 'set', skin: 'off', words: ['off', 'font', 'off'], font: 'off', via: 'auto' })
    expect(parse('font plex')).toEqual({ kind: 'font', name: 'plex' })
    // Sizes (3 Nov 2026): the size rides along as the font key the tool checks, in either part order and with full names.
    expect(parse('font plex 16')).toEqual({ kind: 'font', name: 'plex-16' })
    expect(parse('font ibm plex sans 16')).toEqual({ kind: 'font', name: 'ibm-plex-sans-16' })
    expect(parse('dracula font plex 14')).toEqual({ kind: 'set', skin: 'dracula', words: ['dracula', 'font', 'plex', '14'], font: 'plex-14', via: 'auto' })
    expect(parse('dracula type on font zen maru 18 --tick')).toEqual({ kind: 'set', skin: 'dracula', words: ['dracula', 'type', 'on', 'font', 'zen', 'maru', '18'], type: true, font: 'zen-maru-18', via: 'tick' })
    expect(parse('nord font inter 13 type off')).toEqual({ kind: 'set', skin: 'nord', words: ['nord', 'font', 'inter', '13', 'type', 'off'], font: 'inter-13', type: false, via: 'auto' })
    expect(parse('font inter-tight 17')).toEqual({ kind: 'font', name: 'inter-tight-17' })
    // plex+16 and plex_16 are refused on every route (alone, in a line, with --tick); + and _ still join family names.
    for (const line of ['font plex+16', 'font plex_16', 'dracula font plex+16', 'dracula font plex_16 type on', 'dracula font plex+16 --tick', 'font ibm+plex+sans+16']) {
      const p = parse(line); expect(p.kind === 'bad' ? p.why : `not refused: ${p.kind}`).toContain('Put a space before the size')
    }
    expect(parse('font ibm+plex+sans 16')).toEqual({ kind: 'font', name: 'ibm-plex-sans-16' })
    expect(parse('dracula font ibm_plex_sans --tick')).toEqual({ kind: 'set', skin: 'dracula', words: ['dracula', 'font', 'ibm_plex_sans'], font: 'ibm-plex-sans', via: 'tick' })
    // Malformed sizes and font off with a size are passed on: the tool refuses them before anything changes.
    expect(parse('dracula font off 14')).toEqual({ kind: 'set', skin: 'dracula', words: ['dracula', 'font', 'off', '14'], font: 'off-14', via: 'auto' })
    expect(parse('type on')).toEqual({ kind: 'type', on: true })
    expect(parse('dracula')).toEqual({ kind: 'apply', name: 'dracula', via: 'auto' })
    expect(parse('off --tick')).toEqual({ kind: 'off', via: 'tick' })
    expect(parse('remove --tick')).toEqual({ kind: 'remove', via: 'tick' })
  })
  test('malformed lines are refused here; the tool checks names and the rest', () => {
    const why = (line: string) => { const p = parse(line); return p.kind === 'bad' ? p.why : `not refused: ${p.kind}` }
    expect(why('dracula font plex font lato')).toContain('font is given twice')
    expect(why('dracula type on type off')).toContain('type is given twice')
    expect(why('dracula type maybe')).toContain('type takes on or off')
    expect(why('dracula font')).toContain('font needs a name')
    expect(why('dracula font plex banana type on x')).toContain('I did not understand x')
    expect(why('dracula type on --one-click')).toContain('--tick only')
    expect(why('off type on --tick')).toContain('--tick goes with a skin name')
    expect(parse('font plex type on --tick')).toEqual({ kind: 'start', font: 'plex', type: true }) // the no-skin tick (4 Nov 2026)
    expect(why('Dra.cula type on')).toContain('letters, digits and hyphens')
    expect(why('dracula font a.css')).toContain('Not a font name')
  })
  test('the tick card shows the skin, not a --want option; part: lines survive the summary', () => {
    const base = 'sampled colour checks: 4 of 4 passed (0 unknown)\ndebugger: confirmed closed\nhelper: active until Claude quits\nPORT_STATE: closed\nRESULT: ok\n'
    const r = 'part: font plex: done (no second tick; as the colour helper reports)'
    expect(summary('nord', 0, `${r}\n${base}`, '')).toContain(r)
  })
  test('about explains the one line', () => {
    expect(ABOUT).toContain('/skin dracula font plex type on')
  })
})

// ---- the fonts card (4 Nov 2026) ----
describe('fonts card helpers', () => {
  test('/skin fonts opens the card, /skin fonts off closes it; nothing else after fonts', () => {
    expect(parse('fonts')).toEqual({ kind: 'fonts', show: true })
    expect(parse('FONTS off')).toEqual({ kind: 'fonts', show: false })
    for (const bad of ['fonts on', 'fonts off --tick', 'fonts off x', 'fonts --one-click']) expect(parse(bad).kind).toBe('bad')
  })
  test('the LOOK line is read strictly; anything odd is no look', () => {
    expect(lookInfoOf('x\nLOOK: {"helper":"active","look":["chat.font.literata","rows.size.13"],"type":"on","parts":[]}\nRESULT: ok')).toEqual({ helper: 'active', look: ['chat.font.literata', 'rows.size.13'], type: 'on' })
    expect(lookInfoOf('LOOK: {"helper":"none"}')).toEqual({ helper: 'none', look: null, type: 'unknown' })
    expect(lookInfoOf('LOOK: {"helper":"active","look":["chat.font.<b>"]}')?.look).toBe(null)
    expect(lookInfoOf('LOOK: not json')).toBe(null)
    expect(lookInfoOf('no line')).toBe(null)
  })
  test('choices per part: fonts, sizes and only the weights the shown font has; a font pick drops a weight it lacks', () => {
    expect(SECTIONS.map(s => s.id)).toEqual(['all', 'chat', 'rows', 'headers', 'ui'])
    expect(fontOptions('all')[0]).toEqual({ value: 'claude', label: "Claude's own" })
    expect(setArgs('all', { font: 'noto', size: 'claude', weight: 'claude' })).toEqual(['look', 'set', 'all', 'font=noto'])
    expect(picksOf(['ui.font.plex', 'chat.font.literata'], 'all')).toEqual({ font: 'plex', size: 'claude', weight: 'claude' })
    expect(sizeOptions('all').map(o => o.value)).toEqual(['claude'])
    expect(fontOptions('chat')[0]).toEqual({ value: 'same', label: 'Same as everything else' })
    expect(fontOptions('ui')[0]).toEqual({ value: 'claude', label: "Claude's own" })
    expect(fontOptions('chat').length).toBe(1 + Object.keys(FONT_LABELS).length)
    // The fonts menu lists fonts A to Z by name (22 Nov 2026), after the first choice.
    expect(fontOptions('chat').slice(1).map(o => o.label)).toEqual(['Commissioner', 'Geist', 'Google Sans', 'IBM Plex Sans', 'Inter Tight', 'JetBrains Mono', 'Lato', 'Literata', 'Noto Sans', 'Roboto', 'Zen Maru Gothic'])
    expect(FONT_NAMES.map(n => FONT_LABELS[n])).toEqual(fontOptions('ui').slice(1).map(o => o.label))
    expect(sizeOptions('rows').map(o => o.value)).toEqual(['claude', '12', '13', '14', '15'])
    expect(sizeOptions('ui').map(o => o.value)).toEqual(['claude'])
    expect(weightOptions('chat', 'lato', 'claude').map(o => o.value)).toEqual(['claude', '300', '400'])
    expect(weightOptions('chat', 'same', 'zen-maru').map(o => o.value)).toEqual(['claude', '300', '400', '500'], 'same as everything else follows the ui font')
    expect(weightOptions('headers', 'same', 'claude').map(o => o.value)).toEqual(['claude', '400', '500', '600'])
    expect(withFont('chat', { font: 'plex', size: '16', weight: '500' }, 'lato', 'claude')).toEqual({ font: 'lato', size: '16', weight: 'claude' })
    expect(withFont('chat', { font: 'plex', size: '16', weight: '300' }, 'lato', 'claude')).toEqual({ font: 'lato', size: '16', weight: '300' })
    expect(FONT_WEIGHTS.lato).toEqual([300, 400])
  })
  test('the look -> choices, the argv for one part, and the summary in the tool\'s words', () => {
    const look = ['ui.font.plex', 'chat.font.literata', 'chat.size.16', 'chat.weight.300', 'headers.weight.600']
    expect(picksOf(look, 'chat')).toEqual({ font: 'literata', size: '16', weight: '300' })
    expect(picksOf(look, 'rows')).toEqual(defaultPicks('rows'))
    expect(allPicks(look).ui).toEqual({ font: 'plex', size: 'claude', weight: 'claude' })
    expect(setArgs('chat', { font: 'literata', size: '16', weight: '300' })).toEqual(['look', 'set', 'chat', 'font=literata', 'size=16', 'weight=300'])
    expect(setArgs('ui', { font: 'plex', size: 'claude', weight: 'claude' })).toEqual(['look', 'set', 'ui', 'font=plex'])
    expect(lookSummary(look)).toEqual(['Chat text: Literata, 16px, light 300', 'Project headers: the same font as everything else, semibold 600', 'Everything else: IBM Plex Sans'])
    expect(resultLineOf('LOOK: {}\nChat text done. Fonts now: x.\n(as the colour helper reports; no debugger checked it)\nPORT_STATE: closed\nRESULT: ok', '', 0)).toBe('Chat text done. Fonts now: x.')
    expect(resultLineOf('', 'boom\n', 1)).toBe('boom')
    expect(noLookText('none')).toMatch(/--tick/)
    expect(noLookText('old')).toMatch(/Quit and reopen Claude/)
  })
})

const FONTS_WORLD = (on: On, a: Answers) => {
  const w = world(on, a)
  on('fs.exists', ($, e) => ({ value: false })) // no release.json: the owner's copy, fonts shipped
  // The band's newest stored state, seen on its way down (layout C keeps the proof out of the labels).
  lastBand = null
  on('state.set', async ($, e, next) => { const x = e as { plugin?: string; key?: string; value?: unknown }; if (x.plugin === 'skin' && x.key === 'band') lastBand = x.value as Band; return next(e) })
  return w
}
let lastBand: Band | null = null
const LOOK_SHOW = 'LOOK: {"helper":"active","look":["chat.size.16"],"type":"on","parts":[]}\nfonts: Chat text: the same font as everything else, 16px\ndebugger: not used (switching needs no port)\nPORT_STATE: closed\nRESULT: ok'
test('/skin fonts draws the card with four dropdowns; picks stay in the card until Apply, which sends one part through the helper', OPTS, async ($, on) => {
  const sent: (readonly string[])[] = []
  const w = FONTS_WORLD(on, { look: (argv) => {
    sent.push(bare(argv.slice(2)))
    if (argv[3] === 'show') return [0, LOOK_SHOW]
    return [0, 'LOOK: {"helper":"active","look":["chat.size.16","rows.font.roboto","rows.size.13"],"type":"on","parts":[]}\nSidebar rows done. Fonts now: Chat text: the same font as everything else, 16px; Sidebar rows: Roboto, 13px.\n(as the colour helper reports; no debugger checked it)\ndebugger: not used (switching needs no port)\nPORT_STATE: closed\nRESULT: ok']
  } })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  const r = await $.command.run(cmd('fonts'))
  expect(r.text).toMatch(/The fonts card is open above the message box/)
  expect(r.text).toMatch(/All parts sets one font everywhere/) // the help lives in the reply, not the card
  expect(sent).toEqual([['look', 'show']])
  const ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  // One slim row: a short label, no title, no help paragraph, no summary list.
  expect(await ui.find({ type: 'Text', text: 'Fonts' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /Reskin · fonts|Weight changes|Chat text: / })).toBeUndefined()
  // The card opens on All parts: part and font only.
  expect(await ui.findAll({ type: 'Select' })).toHaveLength(2)
  await ui.select({ key: 'skin-fonts-section', value: 'chat' })
  expect(await ui.findAll({ type: 'Select' })).toHaveLength(4)
  await ui.select({ key: 'skin-fonts-section', value: 'rows' })
  await ui.select({ key: 'skin-fonts-font', value: 'roboto' })
  await ui.select({ key: 'skin-fonts-size', value: '13' })
  expect(sent).toHaveLength(1) // picking sends nothing
  await ui.press({ key: 'skin-fonts-apply' })
  expect(sent.at(-1)).toEqual(['look', 'set', 'rows', 'font=roboto', 'size=13', 'weight=claude'])
  await ui.unmount()
  const after = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect(await after.find({ type: 'Text', text: 'Applied' })).toBeDefined()
  // Claude's own puts the shown part back: font same, Claude's size and weight.
  await after.press({ key: 'skin-fonts-reset' })
  expect(sent.at(-1)).toEqual(['look', 'set', 'rows', 'font=same', 'size=claude', 'weight=claude'])
  await after.press({ key: 'skin-fonts-close' })
  await after.unmount()
  const gone = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect(await gone.find({ type: 'Text', text: 'Fonts' })).toBeUndefined()
  await gone.unmount()
  expect(w.spawns).toHaveLength(0) // never a tick
})

test('/skin fonts with no colour helper says how to start one and offers no Apply; everything else keeps a font only', OPTS, async ($, on) => {
  FONTS_WORLD(on, { look: () => [5, 'LOOK: {"helper":"none"}\nNo colour helper is running in this Claude (no helper session), so nothing was changed.\nPORT_STATE: closed\nRESULT: refused'] })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  const r = await $.command.run(cmd('fonts'))
  expect(r.text).toBe(noLookText('none'))
  const ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect(await ui.find({ type: 'Text', text: noLookText('none') })).toBeDefined()
  expect(await ui.find({ type: 'Button', key: 'skin-fonts-apply' } as never)).toBeUndefined()
  expect(await ui.findAll({ type: 'Select' })).toHaveLength(0)
  await ui.unmount()
  expect((await $.command.run(cmd('fonts off'))).text).toBe('Fonts card closed.')
})

test('two Apply presses at once start one tool run; the card is never left busy', OPTS, async ($, on) => {
  const sent: (readonly string[])[] = []
  FONTS_WORLD(on, { look: (argv) => { sent.push(bare(argv.slice(2))); return [0, argv[3] === 'show' ? LOOK_SHOW : 'LOOK: {"helper":"active","look":["chat.size.16"],"type":"on","parts":[]}\nChat text done.\nPORT_STATE: closed\nRESULT: ok'] } })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  await $.command.run(cmd('fonts'))
  const ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  await Promise.all([ui.press({ key: 'skin-fonts-apply' }), ui.press({ key: 'skin-fonts-apply' })])
  await ui.unmount()
  expect(sent.filter(a => a[1] === 'set')).toHaveLength(1)
  // A /skin run while nothing runs is not blocked by a stuck guard.
  expect((await $.command.run(cmd('fonts'))).text).toMatch(/fonts card is open/)
  const after = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect(await after.find({ type: 'Button', text: 'Apply' } as never)).toBeDefined()
  await after.unmount()
})

test('All parts sets one font for the whole app in one Apply, and shows what the helper proved for every part', OPTS, async ($, on) => {
  const sent: (readonly string[])[] = []
  FONTS_WORLD(on, { look: (argv) => {
    sent.push(bare(argv.slice(2)))
    if (argv[3] === 'show') return [0, 'LOOK: {"helper":"active","look":["chat.font.literata","chat.size.16","rows.font.roboto"],"type":"on","parts":[]}\nRESULT: ok']
    return [0, 'LOOK: {"helper":"active","look":["ui.font.noto","chat.size.16"],"type":"on","parts":[]}\nAll parts done. Fonts now: x.\nPORT_STATE: closed\nRESULT: ok']
  } })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  await $.command.run(cmd('fonts'))
  const ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  await ui.select({ key: 'skin-fonts-font', value: 'noto' })
  await ui.press({ key: 'skin-fonts-apply' })
  expect(sent.at(-1)).toEqual(['look', 'set', 'all', 'font=noto'])
  await ui.unmount()
  const after = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect(await after.find({ type: 'Text', text: 'Applied' })).toBeDefined()
  await after.select({ key: 'skin-fonts-section', value: 'rows' })
  await after.press({ key: 'skin-fonts-apply' })
  expect(sent.at(-1)).toEqual(['look', 'set', 'rows', 'font=same', 'size=claude', 'weight=claude'], 'rows now shows the proved state: its own font is gone')
  await after.unmount()
})

test('the card status is a word when it worked and one short reason when it did not', () => {
  expect(shortStatus('ok', 'Chat text done. Fonts now: a long list.', false)).toBe('Applied')
  expect(shortStatus('ok', 'x', true)).toBe('Reset')
  expect(shortStatus('ok', 'Chat text sent, but what is on now is not proven (something else changed the fonts meanwhile): run /skin check, or open /skin fonts again.', false, false)).toMatch(/not proven/)
  expect(shortStatus('refused', 'Lato has no weight 500 (it has 300, 400). Nothing was changed.', false)).toBe('Lato has no weight 500 (it has 300, 400).')
  expect(shortStatus('failed', 'x'.repeat(300), false).length).toBe(118)
})

// An opener another band mod draws: pressing it opens the card, once, and never resets it.
const OPENER: Plugin = { name: 'bar-host', register: (on) => {
  on('ui.render', { component: 'AbovePrompt' }, async ($, e) => { const { Button } = $.ui.resolve(e); return Button({ key: 'skin-fonts-open', label: 'Fonts', plain: true, dimColor: true, onPress: () => {} }) })
} }
test('a Fonts button in another mod toggles the card (a ✕ too, since the band); opened by /skin fonts it has a ✕ that gives the way back', { ...OPTS, plugins: [OPENER] }, async ($, on) => {
  const sent: (readonly string[])[] = []
  const w = FONTS_WORLD(on, { look: (argv) => { sent.push(bare(argv.slice(2))); return [0, LOOK_SHOW] } })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  const host = await $.ui.mount({ plugin: 'bar-host', surface: 'desktop', ...BAND })
  await host.press({ key: 'skin-fonts-open' })
  await host.unmount()
  expect(sent).toEqual([['look', 'show']])
  const ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  // Hosted by another band (the band itself off): the row alone, no label of its own (the host's opener names it).
  expect(await ui.find({ key: 'skin-fonts-section' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: 'Fonts' })).toBeUndefined()
  expect(await ui.find({ key: 'skin-fonts-close' })).toBeDefined() // ✕ always shown; the opener closes it too
  await ui.unmount()
  const host2 = await $.ui.mount({ plugin: 'bar-host', surface: 'desktop', ...BAND })
  await host2.press({ key: 'skin-fonts-open' })
  await host2.unmount()
  expect(sent).toHaveLength(1) // a second press closes it: no second run
  const closed = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect(await closed.find({ key: 'skin-fonts-apply' })).toBeUndefined()
  await closed.unmount()
  expect((await $.command.run(cmd('fonts'))).text).toMatch(/fonts card is open/)
  const typed = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect(await typed.find({ key: 'skin-fonts-close' })).toBeDefined()
  await typed.press({ key: 'skin-fonts-close' })
  await typed.unmount()
  expect(w.toasts.some(t => /\/skin fonts brings them back/.test(t))).toBe(true)
})


// ---- the no-skin tick (4 Nov 2026) ----
const PLAN_LINE = 'PLAN: {"skin":null,"headers":true,"look":"plex-14","parts":[{"part":"look","value":"plex-14","asked":true},{"part":"headers","value":true,"asked":false}],"words":"sets the fonts (Everything else: IBM Plex Sans; Chat text: the same font as everything else, 14px) and turns on the project headers, as last time"}'
const START_READY = 'Ready. Before you tick, so nothing surprises you:\n- This starts the colour helper only. No skin is put on. Any Reskin skin is taken off. A Claude page may reload once.\n- A "chrome://inspect" tab will open in Chrome. Close it.\n- After this, a small colour helper stays inside Claude until you quit Claude. It can only switch between Reskin\'s own presets, fonts and headers, turn them off, or remove itself; the next change needs no tick.\nNOW: click.\n'
describe('no-skin tick', () => {
  test('routes: fonts, type on, a font with a size, and font with type, each with --tick', () => {
    expect(parse('fonts --tick')).toEqual({ kind: 'start', fonts: true })
    expect(parse('--tick fonts')).toEqual({ kind: 'start', fonts: true })
    expect(parse('type on --tick')).toEqual({ kind: 'start', type: true })
    expect(parse('font plex 14 --tick')).toEqual({ kind: 'start', font: 'plex-14' })
    expect(parse('font IBM Plex Sans --tick')).toEqual({ kind: 'start', font: 'ibm-plex-sans' })
    expect(parse('font plex type on --tick')).toEqual({ kind: 'start', font: 'plex', type: true })
    expect(parse('type on font plex 14 --tick')).toEqual({ kind: 'start', font: 'plex-14', type: true })
    expect(parse('font off type on --tick')).toEqual({ kind: 'start', font: 'off', type: true })
    expect(parse('font plex type off --tick')).toEqual({ kind: 'start', font: 'plex', type: false })
  })
  test('refusals: nothing to turn off, one-click, and /skin off --tick keeps meaning remove', () => {
    for (const bad of ['type off --tick', 'font off --tick', 'font off type off --tick', 'type off font off --tick', 'fonts off --tick']) {
      const r = parse(bad)
      expect(r.kind, bad).toBe('bad')
      expect(r.kind === 'bad' ? r.why : '', bad).toMatch(/Nothing to turn off|fonts --tick/)
    }
    for (const bad of ['type on --one-click', 'font plex --one-click', 'fonts --one-click', 'font plex type on --one-click', 'type on --tick --one-click']) expect(parse(bad).kind, bad).toBe('bad')
    expect(parse('off --tick')).toEqual({ kind: 'off', via: 'tick' })
    expect(parse('off type on --tick').kind).toBe('bad')
    expect(parse('font list --tick').kind).toBe('bad')
  })
  test('the PLAN line: well-formed plain words only; parts none is an empty string; anything odd is no plan', () => {
    expect(planOf(`x\n${PLAN_LINE}\nREADY_TO_TICK`)).toMatch(/^sets the fonts \(Everything else: IBM Plex Sans; Chat text: .*14px\) and turns on the project headers, as last time$/)
    expect(planOf('PLAN: {"skin":null,"headers":null,"look":null,"parts":[],"words":""}')).toBe('')
    expect(planOf('PLAN: {"skin":"dracula","parts":[],"words":""}')).toBe(null)
    expect(planOf('PLAN: not json')).toBe(null)
    expect(planOf('no plan here')).toBe(null)
    expect(planOf(`PLAN: {"skin":null,"parts":[1],"words":"a\\u0007b"}`)).toBe('a b')
  })
  test('card text: start, then the fixed disclosure, then the plan; the fallback line says the same', () => {
    for (const where of ['chrome-running', 'chrome-starts', 'message'] as const) {
      const text = cardParagraph({ skin: 'off', where, start: true, plan: 'turns on the project headers' }).join(CARD.menu)
      expect(text).toMatch(/^To start the colour helper \(the small part of Reskin that keeps later changes click-free\), click Developer › Enable Main Process Debugger in the top menu bar\./)
      expect(text).toContain(START_FACTS)
      expect(text).toContain(`${START_FACTS} This also turns on the project headers.`)
      expect(text).not.toMatch(/skin goes on|remove the skin|Skins stay/)
    }
    expect(cardParagraph({ skin: 'off', where: 'message', start: true, plan: '' }).join('')).toMatch(/a Claude window may reload once\.$/)
    expect(START_FACTS).toBe('No skin is put on, any Reskin skin is taken off, and a Claude window may reload once.')
    expect(startStatus('turns on the project headers', 60)).toBe(`Reskin: to start the colour helper, click Developer > Enable Main Process Debugger once (60 s). ${START_FACTS} This also turns on the project headers.`)
    expect(startStatus('', 60).endsWith('reload once.')).toBe(true)
    expect(cardFacts(`${START_READY}${PLAN_LINE}`)).toMatchObject({ start: true, helper: true, where: 'chrome-running' })
    expect(cardFacts(START_READY).start).toBe(true)
    expect(cardFacts(START_READY).plan).toBe('')
    expect(CARD.applyingStart).not.toMatch(/Paint/)
  })
  test('the answer: success only on RESULT ok; a failure says the helper and done parts may be on', () => {
    const ok = 'part: type on: done (no second tick; as the colour helper reports) [remembered]\nsampled colour checks: not applicable (no skin put on); no skin on: confirmed (as the colour helper reports; no debugger checked it)\ndebugger: confirmed closed\nhelper: active until Claude quits\nPORT_STATE: closed\nRESULT: ok\n'
    const a = startSummary(0, ok, '')
    expect(a.split('\n')[0]).toBe(START_DONE)
    expect(a).toContain('part: type on: done')
    expect(a).not.toContain('Skin removed')
    const bad = 'part: font plex: done, but not proven now: run /skin check\npart: the colour helper is on, but type on did not complete; what is on now is not proven (run /skin check). No skin was put on.\nsampled colour checks: not applicable (no skin put on); no skin on: confirmed\ndebugger: confirmed closed\nhelper: active\nPORT_STATE: closed\nRESULT: failed\n'
    const b = startSummary(1, bad, '')
    expect(b).not.toContain(START_DONE)
    expect(b).toMatch(/^The colour helper start did not finish \(exit 1\)\. The helper and any part reported done may already be on\./)
    expect(b).toContain('part: font plex: done, but not proven now')
    expect(startSummary(0, ok.replace('RESULT: ok', 'RESULT: failed'), '')).not.toContain(START_DONE)
    // A missing result line is never success, nor is exit 0 with refused.
    const none = startSummary(0, '', '')
    expect(none).not.toContain(START_DONE); expect(none).not.toContain('Skin removed')
    expect(none).toMatch(/^The colour helper start did not finish \(exit 0, no result line\)\./)
    expect(startSummary(0, ok.replace('RESULT: ok\n', ''), '')).not.toContain(START_DONE)
    const refused = startSummary(0, 'A colour helper is already running, so no tick is needed.\nPORT_STATE: closed\nRESULT: refused\n', '')
    expect(refused).not.toContain(START_DONE); expect(refused).toContain('Not started.')
    expect([startResult('RESULT: ok'), startResult(''), startResult('RESULT: maybe')]).toEqual(['ok', null, null])
  })
})

test('/skin type on --tick goes straight to tick off: no status or switch first, never one-click', OPTS, async ($, on) => {
  const w = world(on, { tick: ['Ready. x\n', 'READY_TO_TICK\n', 'part: type on: done\nsampled colour checks: not applicable (no skin put on); no skin on: confirmed\ndebugger: confirmed closed\nhelper: active until Claude quits\nPORT_STATE: closed\nRESULT: ok\n'] })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  const r = await $.command.run(cmd('type on --tick'))
  expect(w.spawns.map(a => a.slice(2))).toEqual([['tick', 'off', '--want-type=on']])
  expect(tool(w.runs)).toHaveLength(0)
  expect(r.text.split('\n')[0]).toBe(START_DONE)
  await $.command.run(cmd('font plex 14 --tick'))
  await $.command.run(cmd('font plex type on --tick'))
  await $.command.run(cmd('off --tick'))
  expect(w.spawns.map(a => a.slice(2))).toEqual([['tick', 'off', '--want-type=on'], ['tick', 'off', '--want-font=plex-14'], ['tick', 'off', '--want-font=plex', '--want-type=on'], ['tick', 'remove']])
  expect(tool(w.runs)).toHaveLength(0)
})

test('/skin fonts --tick opens the fonts card after a good run, and not after a failed one', OPTS, async ($, on) => {
  let code = 0
  let noResult = false
  on('fs.exists', () => ({ value: false })) // no release.json: the owner's copy, fonts shipped
  mock.clock(on)
  const w = world(on, {
    look: () => [0, 'LOOK: {"helper":"active","look":[],"type":"off","parts":[]}\nPORT_STATE: closed\nRESULT: ok'],
    spawn: async function* () {
      yield { stream: 'stdout', text: 'Ready. x\nREADY_TO_TICK\n' }
      yield { stream: 'stdout', text: `debugger: confirmed closed\nhelper: active\nPORT_STATE: closed\n${noResult ? '' : `RESULT: ${code === 0 ? 'ok' : 'failed'}\n`}` }
      return { value: { code, signal: null } }
    },
  })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  const r = await $.command.run(cmd('fonts --tick'))
  expect(w.spawns.map(a => a.slice(2))).toEqual([['tick', 'off']])
  expect(tool(w.runs).map(a => a.slice(2))).toEqual([['look', 'show']])
  expect(r.text).toContain(START_DONE)
  expect(r.text).toContain('The fonts card is open')
  await $.command.run(cmd('fonts off'))
  code = 1
  const f = await $.command.run(cmd('fonts --tick'))
  expect(tool(w.runs).map(a => a.slice(2))).toEqual([['look', 'show']]) // no second look: the card stays closed
  expect(f.text).toMatch(/^The colour helper start did not finish/)
  // Exit 0 but no RESULT line: not a success, and the card stays closed.
  code = 0; noResult = true
  const g = await $.command.run(cmd('fonts --tick'))
  expect(tool(w.runs).map(a => a.slice(2))).toEqual([['look', 'show']])
  expect(g.text).toMatch(/^The colour helper start did not finish \(exit 0, no result line\)/)
})

test('the no-skin card: title, disclosure and plan from a PLAN line split across output pieces; the fallback line too', OPTS, async ($, on) => {
  let finish = () => {}
  const done = new Promise<void>(r => { finish = r })
  const w = world(on, { spawn: async function* () {
    yield { stream: 'stdout', text: START_READY }
    yield { stream: 'stdout', text: PLAN_LINE.slice(0, 40) }
    yield { stream: 'stdout', text: `${PLAN_LINE.slice(40)}\nREAD` }
    yield { stream: 'stdout', text: 'Y_TO_TICK\n' }
    await done
    yield { stream: 'stdout', text: '[3.00s] debugger port seen: stop clicking\n' }
    yield { stream: 'stdout', text: 'debugger: confirmed closed\nPORT_STATE: closed\nRESULT: ok\n' }
    return { value: { code: 0, signal: null } }
  } })
  const clock = mock.clock(on)
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  const running = $.command.run(cmd('type on --tick'))
  await clock.advance(0)
  // Not drawn yet: the one-line fallback carries the same words.
  await clock.advance(1_600)
  expect(w.statuses).toContain(startStatus('sets the fonts (Everything else: IBM Plex Sans; Chat text: the same font as everything else, 14px) and turns on the project headers, as last time', 60))
  const ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect(await ui.find({ type: 'Text', text: 'Reskin · colour helper' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^To start the colour helper \(the small part of Reskin that keeps later changes click-free\), click Developer › Enable Main Process Debugger.*No skin is put on, any Reskin skin is taken off, and a Claude window may reload once\. This also sets the fonts \(Everything else: IBM Plex Sans.*and turns on the project headers, as last time\.$/ })).toBeDefined()
  await ui.unmount()
  finish()
  await clock.advance(0)
  await running
})


// ---- the appearance band (5 Nov 2026, design 2) ----
import { BAND0, OPENER_LABELS, actionOf, bandStatusOf, bandWord, proofOf, rowState, skinOptions } from '../hooks/band'
import type { Band, Proof } from '../hooks/band'
// What the band's proof claims now (layout C shows no claims in the labels; the proof still sets the accent, the row's
// helper state and the dropdown's starting value). The old label words, read from Reskin's stored band state, so the
// read-ordering tests below keep checking which read won.
function claimWords(p: Proof | null): string[] {
  if (p === null || p.helper !== 'active') return ['Skins', 'Fonts', 'Sidebar']
  const skin = p.skin === 'unknown' ? 'Skins' : p.skin === 'off' ? "Skins: Claude's" : `Skins: ${p.skin === 'vs' ? 'VS' : p.skin.split('-').map(w => w[0]!.toUpperCase() + w.slice(1)).join(' ')}`
  return [skin, 'Fonts', p.sidebar === 'on' ? 'Sidebar: On' : p.sidebar === 'off' ? 'Sidebar: Off' : 'Sidebar']
}
const claims = async (_$: unknown) => claimWords(lastBand?.proof ?? null)
// The three openers' words (none open: each a plain Button with its label).
const openerWords = async (ui: { find: (q: { key: string }) => Promise<unknown> }) => Promise.all(['skin-skins-open', 'skin-fonts-open', 'skin-sidebar-open'].map(async k => ((await ui.find({ key: k })) as { props?: { label?: string } } | undefined)?.props?.label))
const PROVEN = 'LOOK: {"helper":"active","look":[],"type":"on","parts":[],"skin":"dracula","sidebar":"on","mode":"dark","accent":"#bd93f9"}\nfonts: Claude\'s own everywhere\nPORT_STATE: closed\nRESULT: ok'
const UNPROVEN = 'LOOK: {"helper":"active","look":[],"type":"on","parts":[],"skin":"unknown","sidebar":"unknown","mode":"unknown","accent":null}\nPORT_STATE: closed\nRESULT: ok'
const NONE = 'LOOK: {"helper":"none"}\nNo colour helper is running in this Claude (no helper session), so nothing was changed.\nPORT_STATE: closed\nRESULT: refused'
const BAR: Plugin = { name: 'bar-host', register: (on) => {
  on('ui.render', { component: 'AbovePrompt' }, async ($, e) => { const { Button, Box } = $.ui.resolve(e); return Box({ children: [Button({ key: 'skin-skins-open', label: 'Skins', plain: true, onPress: () => {} }), Button({ key: 'skin-sidebar-open', label: 'Sidebar', plain: true, onPress: () => {} }), Button({ key: 'skin-fonts-open', label: 'Fonts', plain: true, onPress: () => {} })] } as never) })
} }
// Another mod drawing a button with Reskin's own setup key: its press must never start anything.
const FAKE: Plugin = { name: 'fake-host', register: (on) => {
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => { const { Button, Box } = $.ui.resolve(e); const below = await next(e); return Box({ children: [Button({ key: 'skin-band-setup', label: 'x', plain: true, onPress: () => {} }), ...(below && (below as { type?: string }).type !== 'engine' ? [below] : [])] } as never) })
} }

describe('band helpers', () => {
  test('proof is read strictly: claims only from an active helper, accent only as #rrggbb with a proven skin and mode', () => {
    expect(proofOf(PROVEN)).toEqual({ helper: 'active', skin: 'dracula', sidebar: 'on', mode: 'dark', accent: '#bd93f9' })
    expect(proofOf(NONE)).toEqual({ helper: 'none', skin: 'unknown', sidebar: 'unknown', mode: 'unknown', accent: null })
    expect(proofOf('LOOK: {"helper":"active","skin":"dracula","mode":"unknown","accent":"#bd93f9"}').accent).toBe(null)
    expect(proofOf('LOOK: {"helper":"active","skin":"off","mode":"dark","accent":"#bd93f9"}').accent).toBe(null)
    for (const bad of ['#BD93F9', 'red', '#bd93f9; x', 'var(--x)']) expect(proofOf(`LOOK: {"helper":"active","skin":"dracula","mode":"dark","accent":${JSON.stringify(bad)}}`).accent).toBe(null)
    expect(proofOf('LOOK: {"helper":"active","skin":"../x"}').skin).toBe('unknown')
    expect(proofOf('LOOK: {"helper":"active","sidebar":true}').sidebar).toBe('unknown')
    expect(proofOf('no look line').helper).toBe('unread')
    expect(proofOf('LOOK: not json').helper).toBe('unread')
  })
  test('layout C: opener labels are always the plain words; a status is kept whole up to 400 characters', () => {
    expect(OPENER_LABELS).toEqual({ skins: 'Skins', fonts: 'Fonts', sidebar: 'Sidebar' })
    expect(bandStatusOf('Skin nord applied by the colour helper; 5 of 5 colour checks passed, debugger not used.', '', 0)).not.toMatch(/…$/) // no 90-character cut
    expect(bandStatusOf('x'.repeat(500), '', 0)).toHaveLength(400)
  })
  test('every button has fixed tool arguments; only setup ticks, in tick mode, never one-click', () => {
    const d = { skin: 'nord', sidebar: 'off' as const }
    expect(actionOf('skins', 'apply', d)).toEqual({ runner: 'quick', args: ['switch', 'nord'] })
    expect(actionOf('skins', 'reset', d)).toEqual({ runner: 'quick', args: ['switch', 'off'] })
    expect(actionOf('skins', 'setup', d)).toEqual({ runner: 'tick', args: ['tick', 'nord'] })
    expect(actionOf('skins', 'setup', { ...d, skin: 'off' })).toEqual({ runner: 'tick', args: ['tick', 'off'] })
    expect(actionOf('skins', 'apply', { ...d, skin: '--one-click' })).toEqual({ runner: 'quick', args: ['switch', 'off'] })
    expect(actionOf('sidebar', 'apply', d)).toEqual({ runner: 'quick', args: ['type', 'off'] })
    expect(actionOf('sidebar', 'reset', d)).toBe(null)
    expect(actionOf('sidebar', 'setup', d)).toEqual({ runner: 'tick', args: ['tick', 'off', '--want-type=off'] })
    expect(actionOf('fonts', 'setup', d)).toEqual({ runner: 'tick', args: ['tick', 'off'] })
    expect(actionOf('fonts', 'apply', d)).toBe(null)
    for (const r of ['skins', 'sidebar', 'fonts'] as const) for (const b of ['apply', 'reset', 'setup'] as const) expect(JSON.stringify(actionOf(r, b, d))).not.toMatch(/one-click|remove/)
  })
  test('helper states: only a proven none offers setup', () => {
    expect(rowState('active')).toEqual({ controls: true, setup: false, text: '' })
    expect(rowState('none')).toEqual({ controls: true, setup: true, text: '' })
    for (const h of ['old', 'outdated', 'unknown', 'noanswer', 'unread', 'x']) { expect(rowState(h).setup).toBe(false); expect(rowState(h).controls).toBe(false) }
  })
  test('band words, and the skin list ends with Claude\'s own colours', () => {
    expect(bandWord('band on')).toBe(true); expect(bandWord(' BAND off ')).toBe(false)
    for (const b of ['band', 'band maybe', 'band on off']) expect(bandWord(b)).toBe('bad')
    expect(bandWord('dracula')).toBe(null)
    expect(skinOptions(['nord', 'vs']).map(o => o.label)).toEqual(['Nord', 'VS', "Claude's own colours"])
  })
})

test('/skin band on draws three openers, remembered; their proof (name, On, accent) is held from the read, the labels stay plain', OPTS, async ($, on) => {
  let answer = UNPROVEN
  const w = FONTS_WORLD(on, { look: () => [0, answer] })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  const before = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect(await before.find({ key: 'skin-skins-open' })).toBeUndefined() // off by default
  await before.unmount()
  expect((await $.command.run(cmd('band on'))).text).toMatch(/Appearance band on/)
  await new Promise(r => setTimeout(r, 20))
  let ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect(await claims($)).toEqual(['Skins', 'Fonts', 'Sidebar'])
  await ui.unmount()
  answer = PROVEN
  await $.command.run(cmd('band on'))
  await new Promise(r => setTimeout(r, 20))
  ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect(await claims($)).toEqual(['Skins: Dracula', 'Fonts', 'Sidebar: On'])
  expect(await openerWords(ui)).toEqual(['Skins', 'Fonts', 'Sidebar']) // layout C: the labels never show the claims
  await ui.unmount()
  // A typed change clears the claims at once (and they come back only from a new read).
  answer = UNPROVEN
  await $.command.run(cmd('one-light'))
  await new Promise(r => setTimeout(r, 20))
  ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect(await claims($)).toEqual(['Skins', 'Fonts', 'Sidebar'])
  await ui.unmount()
  expect((await $.command.run(cmd('band off'))).text).toMatch(/band off/)
  ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect(await ui.find({ key: 'skin-skins-open' })).toBeUndefined()
  await ui.unmount()
  void w
})

test('the band stays on across sessions (remembered), with plain words until its first read answers', { ...OPTS }, async ($, on) => {
  FONTS_WORLD(on, { store: { band: true }, look: () => [0, PROVEN] })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  await new Promise(r => setTimeout(r, 20))
  const ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect((await claims($))[0]).toBe('Skins: Dracula')
  await ui.unmount()
})

test('Skins row: the pick is a draft; Apply switches through the helper with a lock wait, never a tick; the label follows proof only', OPTS, async ($, on) => {
  const raw: (readonly string[])[] = []
  let answer = PROVEN
  const w = FONTS_WORLD(on, { raw, look: () => [0, answer] })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  await $.command.run(cmd('band on'))
  await new Promise(r => setTimeout(r, 20))
  let ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  await ui.press({ key: 'skin-skins-open' })
  await new Promise(r => setTimeout(r, 20))
  await ui.unmount()
  ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  const sel = await ui.find({ key: 'skin-band-skin' })
  expect(sel).toBeDefined()
  expect((sel as { props: { value: string } }).props.value).toBe('dracula') // the proven skin
  await ui.select({ key: 'skin-band-skin', value: 'one-light' })
  await ui.unmount()
  expect(raw.filter(a => a[2] === 'switch')).toHaveLength(0) // a pick changes nothing
  ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect(await ui.find({ key: 'skin-band-reset' })).toBeDefined()
  expect(await ui.find({ key: 'skin-band-close' })).toBeDefined()
  await ui.press({ key: 'skin-band-apply' })
  await ui.unmount()
  await new Promise(r => setTimeout(r, 20))
  const sw = raw.filter(a => a[2] === 'switch')
  expect(sw.map(a => a.slice(2))).toEqual([['switch', 'one-light', '--lock-wait=20000']])
  expect(w.spawns).toHaveLength(0) // no tick
  void answer
})

test('layout C: the open row holds each dropdown in a box that never shrinks, at its natural width, no "Project headers" label', OPTS, async ($, on) => {
  FONTS_WORLD(on, { look: () => [0, PROVEN] })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  await $.command.run(cmd('band on'))
  await new Promise(r => setTimeout(r, 20))
  for (const [opener, sel] of [['skin-skins-open', 'skin-band-skin'], ['skin-sidebar-open', 'skin-band-sidebar']] as const) {
    let ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
    await ui.press({ key: opener })
    await new Promise(r => setTimeout(r, 20))
    await ui.unmount()
    ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
    const box = (await ui.find({ key: `${sel}-box` })) as { props: { width: number; minWidth: number; flexShrink: number } } | undefined
    expect(box).toBeDefined()
    expect(box!.props.flexShrink).toBe(0)
    expect(box!.props.width).toBeUndefined() // natural width (the owner's live look 2: a guessed width left wide gaps)
    expect(box!.props.minWidth).toBeUndefined()
    expect(await ui.find({ type: 'Text', text: 'Project headers' } as never)).toBeUndefined()
    expect(await ui.find({ key: 'skin-band-apply' })).toBeDefined()
    expect(await ui.find({ key: 'skin-band-close' })).toBeDefined()
    // the owner's live look: a gap under the openers, the ✕ alone at the far right after a spacer, the choices at the left.
    const rowBox = (await ui.find({ key: 'skin-band-row' })) as { props: { paddingTop?: number } } | undefined
    expect(rowBox?.props.paddingTop).toBe(1)
    const rowLine = await ui.find({ key: 'skin-band-rowline' })
    const kids = ((rowLine as { children?: { props?: { key?: string; flexGrow?: number } }[] } | undefined)?.children ?? [])
    expect(kids.map(k => k.props?.key)).toEqual(['skin-band-line', undefined, 'skin-band-close-cell'])
    expect(kids[1]?.props?.flexGrow).toBe(1)
    expect(await openerWords(ui)).toEqual(['Skins', 'Fonts', 'Sidebar']) // plain words, the open one too
    await ui.press({ key: 'skin-band-close' })
    await ui.unmount()
  }
})

test('layout C: the fonts row (typed and from the band) wraps whole non-shrinking dropdowns, Apply and Reset together, at 40 to 100 cells', OPTS, async ($, on) => {
  FONTS_WORLD(on, { look: () => [0, LOOK_SHOW] })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  type Found = { props: Record<string, unknown> } | undefined
  const checkRow = async (cols: number, line: string) => {
    const ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND, props: { ...BAND.props, bodyColumns: cols } })
    await ui.select({ key: 'skin-fonts-section', value: 'chat' }) // the widest part: four dropdowns
    const row = (await ui.find({ key: line })) as Found
    expect(row?.props.flexWrap).toBe('wrap')
    for (const k of ['skin-fonts-section', 'skin-fonts-font', 'skin-fonts-size', 'skin-fonts-weight']) {
      const box = (await ui.find({ key: `${k}-box` })) as Found
      expect(box?.props.flexShrink).toBe(0)
      expect(box?.props.width).toBeUndefined()
    }
    const actions = (await ui.find({ key: 'skin-band-actions' })) as Found
    expect(actions?.props.flexShrink).toBe(0)
    expect(await ui.find({ key: 'skin-fonts-reset' })).toBeDefined()
    await ui.unmount()
  }
  // Typed /skin fonts with the band off.
  await $.command.run(cmd('fonts'))
  for (const cols of [40, 60, 80, 100]) await checkRow(cols, 'skin-fonts-line')
  let ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  await ui.press({ key: 'skin-fonts-close' })
  await ui.unmount()
  // The band's Fonts opener.
  await $.command.run(cmd('band on'))
  await new Promise(r => setTimeout(r, 20))
  ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  await ui.press({ key: 'skin-fonts-open' })
  await new Promise(r => setTimeout(r, 20))
  await ui.unmount()
  for (const cols of [40, 60, 80, 100]) await checkRow(cols, 'skin-band-line')
})

test('no helper: Apply is replaced by one setup button, which ticks in tick mode; another plugin can open a row but not press its buttons', { ...OPTS, plugins: [BAR] }, async ($, on) => {
  const raw: (readonly string[])[] = []
  const w = FONTS_WORLD(on, { raw, look: () => [5, NONE] })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  const host = await $.ui.mount({ plugin: 'bar-host', surface: 'desktop', ...BAND })
  await host.press({ key: 'skin-sidebar-open' }) // the band itself is off: the row opens alone, hosted
  await new Promise(r => setTimeout(r, 20))
  await host.unmount()
  let ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect(await ui.find({ key: 'skin-band-apply' })).toBeUndefined()
  expect(await ui.find({ key: 'skin-band-setup' })).toBeDefined()
  expect(await ui.find({ key: 'skin-band-close' })).toBeDefined()
  await ui.select({ key: 'skin-band-sidebar', value: 'off' })
  await ui.press({ key: 'skin-band-setup' })
  await ui.unmount()
  await new Promise(r => setTimeout(r, 20))
  expect(w.spawns.map(a => a.slice(2))).toEqual([['tick', 'off', '--want-type=off']])
  expect(raw.filter(a => a.includes('--one-click') || a[2] === 'one-click')).toHaveLength(0)
})

test('helper states the row cannot act on: old says quit and reopen, an unreadable answer says try again; no buttons', OPTS, async ($, on) => {
  let answer = 'LOOK: {"helper":"old"}\nRESULT: refused'
  FONTS_WORLD(on, { look: () => [5, answer] })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  await $.command.run(cmd('band on'))
  let ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  await ui.press({ key: 'skin-skins-open' })
  await new Promise(r => setTimeout(r, 20))
  await ui.unmount()
  ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect(((await ui.find({ type: 'Text', text: /quit and reopen Claude/ } as never)) as { props: { wrap?: string } }).props.wrap).toBe('wrap') // wrapped, never cut
  // the owner's live look 2: messages sit last in the wrapping group (after Reset when they fit), in a box that may shrink.
  const lineKids = (((await ui.find({ key: 'skin-band-line' })) as { children?: { props?: { key?: string; flexShrink?: number; minWidth?: number } }[] } | undefined)?.children ?? [])
  expect(lineKids.at(-1)?.props?.key).toBe('skin-band-notes')
  expect(lineKids.at(-1)?.props?.minWidth).toBe(0)
  for (const k of ['skin-band-apply', 'skin-band-reset', 'skin-band-setup']) expect(await ui.find({ key: k })).toBeUndefined()
  expect(await ui.find({ key: 'skin-band-close' })).toBeDefined()
  await ui.press({ key: 'skin-band-close' })
  await ui.unmount()
  answer = 'garbage'
  ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  await ui.press({ key: 'skin-sidebar-open' })
  await new Promise(r => setTimeout(r, 20))
  await ui.unmount()
  ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect(await ui.find({ type: 'Text', text: /Could not reach the colour helper/ } as never)).toBeDefined()
  expect(await ui.find({ key: 'skin-band-setup' })).toBeUndefined()
  await ui.unmount()
})

test('one row at a time: Fonts replaces Skins, an opener pressed again closes its row', OPTS, async ($, on) => {
  FONTS_WORLD(on, { look: () => [0, PROVEN] })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  await $.command.run(cmd('band on'))
  let ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  await ui.press({ key: 'skin-skins-open' })
  await new Promise(r => setTimeout(r, 20))
  await ui.press({ key: 'skin-fonts-open' })
  await new Promise(r => setTimeout(r, 20))
  await ui.unmount()
  ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect(await ui.find({ key: 'skin-band-skin' })).toBeUndefined()
  expect(await ui.find({ key: 'skin-fonts-section' })).toBeDefined()
  await ui.press({ key: 'skin-fonts-open' })
  await ui.unmount()
  ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect(await ui.find({ key: 'skin-fonts-section' })).toBeUndefined()
  expect(await ui.find({ key: 'skin-skins-open' })).toBeDefined()
  await ui.unmount()
})

test('a read begun before a change never shows its claims; a typed command during a read still runs (with a lock wait)', OPTS, async ($, on) => {
  const clock = mock.clock(on)
  const raw: (readonly string[])[] = []
  let calls = 0
  FONTS_WORLD(on, { raw, look: async () => { calls++; if (calls === 1) await clock.sleep(5_000); return [0, calls === 1 ? PROVEN : UNPROVEN] } })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  void $.command.run(cmd('band on')) // starts the slow read
  await clock.settle()
  const typed = $.command.run(cmd('one-light')) // arrives during the read: not refused by the mod
  await clock.settle()
  await clock.advance(6_000)
  const r = await typed
  expect(r.text).not.toMatch(/already running/)
  expect(raw.find(a => a[2] === 'switch')?.slice(2)).toEqual(['switch', 'one-light', '--lock-wait=20000'])
  await clock.advance(1_000)
  const ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect((await claims($))[0]).toBe('Skins') // the old read was dropped
  await ui.unmount()
})

test('a change slower than its limit is not ended: the answer says it is still finishing, and a tick waits for it', OPTS, async ($, on) => {
  const clock = mock.clock(on)
  let pulled = 0
  // The slow change prints one line at 42 s (after the mod stopped waiting) and its result at 45 s: both are drained.
  const w = FONTS_WORLD(on, { look: () => [0, UNPROVEN], slowSwitch: async function* () {
    await clock.sleep(42_000); pulled++; yield { stream: 'stdout', text: 'still working\n' }
    await clock.sleep(3_000); pulled++; yield { stream: 'stdout', text: 'Skin one-light applied.\nRESULT: ok\n' }
  } })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  const first = $.command.run(cmd('one-light'))
  await clock.settle()
  await clock.advance(41_000) // past 20 s + the 20 s lock wait
  const r = await first
  expect(r.text).toMatch(/still finishing/)
  // A tick typed now waits for that change to end (it ends at 45 s), then starts.
  const tick = $.command.run(cmd('dracula --tick'))
  await clock.settle()
  expect(w.spawns).toHaveLength(0)
  await clock.advance(5_000)
  await clock.settle()
  expect(w.spawns.map(a => a.slice(2))).toEqual([['tick', 'dracula']])
  expect(pulled).toBe(2) // drained to its end, never cut off
  await clock.advance(60_000)
  await tick
})

test('a tick whose wait for earlier work runs out is refused without starting', OPTS, async ($, on) => {
  const clock = mock.clock(on)
  const w = FONTS_WORLD(on, { look: () => [0, UNPROVEN], later: async (argv) => { if (argv[2] === 'switch') await clock.sleep(200_000) } })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  const first = $.command.run(cmd('one-light'))
  await clock.settle(); await clock.advance(41_000)
  expect((await first).text).toMatch(/still finishing/)
  const tick = $.command.run(cmd('dracula --tick'))
  await clock.settle(); await clock.advance(26_000)
  expect((await tick).text).toMatch(/still finishing; try again/)
  expect(w.spawns).toHaveLength(0)
})

test('a button with Reskin\'s setup key drawn by another mod starts nothing', { ...OPTS, plugins: [FAKE, BAR] }, async ($, on) => {
  const w = FONTS_WORLD(on, { look: () => [5, NONE] })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  const host = await $.ui.mount({ plugin: 'bar-host', surface: 'desktop', ...BAND })
  await host.press({ key: 'skin-sidebar-open' })
  await host.unmount()
  await new Promise(r => setTimeout(r, 20))
  const fake = await $.ui.mount({ plugin: 'fake-host', surface: 'desktop', ...BAND })
  await fake.press({ key: 'skin-band-setup' })
  await fake.unmount()
  await new Promise(r => setTimeout(r, 20))
  expect(w.spawns).toHaveLength(0)
})

// ---- band fixes (5 Nov 2026), part 1 ----
test('band: a failed setup keeps the whole answer visible, debugger warning included', OPTS, async ($, on) => {
  const w = FONTS_WORLD(on, { look: () => [5, NONE], tickCode: 3, tick: ['READY_TO_TICK\n', 'Something went wrong after the tick.\nUntick Developer > Enable Main Process Debugger now: the debugger port may still be open.\nPORT_STATE: open\nRESULT: failed\n'] })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  await $.command.run(cmd('band on'))
  const ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  await ui.press({ key: 'skin-sidebar-open' })
  await new Promise(r => setTimeout(r, 20))
  await ui.unmount()
  const ui2 = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  await ui2.press({ key: 'skin-band-setup' })
  await ui2.unmount()
  await new Promise(r => setTimeout(r, 20))
  expect(w.spawns).toHaveLength(1)
  expect(w.toasts.some(t => /Enable Main Process Debugger/.test(t))).toBe(true)
  expect(w.statuses.some(t => typeof t === 'string' && /Enable Main Process Debugger/.test(t))).toBe(true)
})

test('band: one operation at a time: an opener pressed while a typed /skin fonts reads is refused with a note', { ...OPTS, plugins: [BAR] }, async ($, on) => {
  const clock = mock.clock(on)
  let n = 0
  FONTS_WORLD(on, { look: async () => { n++; if (n === 1) await clock.sleep(5_000); return [0, PROVEN] } })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  await $.command.run(cmd('band on'))
  await clock.advance(6_000) // the band-on read
  n = 0
  const p1 = $.command.run(cmd('fonts')) // a slow Fonts opening (its read takes 5 s)
  await clock.settle()
  const ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  await ui.press({ key: 'skin-sidebar-open' }) // a newer opening, while the Fonts read is still going
  await clock.advance(6_000)
  await p1
  expect(n).toBeGreaterThanOrEqual(1) // the slow Fonts read really ran
  await ui.unmount()
  const ui2 = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect(await ui2.find({ key: 'skin-fonts-section' })).toBeDefined()
  expect(await ui2.find({ key: 'skin-band-sidebar' })).toBeUndefined()
  await ui2.unmount()
})

test('band: /skin band off closes the fonts row too', OPTS, async ($, on) => {
  FONTS_WORLD(on, { look: () => [0, PROVEN] })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  await $.command.run(cmd('band on'))
  await $.command.run(cmd('fonts'))
  await $.command.run(cmd('band off'))
  const ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect(await ui.find({ key: 'skin-fonts-section' })).toBeUndefined()
  expect(await ui.find({ key: 'skin-band-skin' })).toBeUndefined()
  await ui.unmount()
})

test('band: a command typed while the Fonts opener reads is not refused by the mod', OPTS, async ($, on) => {
  const clock = mock.clock(on)
  FONTS_WORLD(on, { look: async () => { await clock.sleep(5_000); return [0, PROVEN] } })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  void $.command.run(cmd('band on'))
  await clock.settle(); await clock.advance(6_000)
  const ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  const pressed = ui.press({ key: 'skin-fonts-open' })
  await clock.settle()
  const r = $.command.run(cmd('status'))
  await clock.advance(6_000)
  expect((await r).text).not.toMatch(/already running/)
  await pressed
  await ui.unmount()
})

test('band: a change during an older read gets a fresh read afterwards, whose claims show', OPTS, async ($, on) => {
  const clock = mock.clock(on)
  let n = 0
  FONTS_WORLD(on, { look: async () => { n++; if (n === 1) { await clock.sleep(5_000); return [0, UNPROVEN] } return [0, PROVEN] } })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  void $.command.run(cmd('band on'))
  await clock.settle()
  const typed = $.command.run(cmd('one-light'))
  await clock.settle()
  await clock.advance(6_000)
  await typed
  await clock.advance(1_000)
  expect(n).toBe(2)
  const ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect((await claims($))[0]).toBe('Skins: Dracula')
  await ui.unmount()
})

test('band: a read that runs out of time stops holding up a tick once its tool has ended', OPTS, async ($, on) => {
  const clock = mock.clock(on)
  const w = FONTS_WORLD(on, { look: async () => { await clock.sleep(16_000); return [0, PROVEN] } })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  void $.command.run(cmd('band on'))
  await clock.settle()
  const tick = $.command.run(cmd('dracula --tick'))
  await clock.settle()
  expect(w.spawns).toHaveLength(0)
  await clock.advance(15_500) // the read's 15 s deadline: the band is free, but its tool is still running
  await clock.settle()
  expect(w.spawns).toHaveLength(0)
  await clock.advance(1_000) // the tool ends: the tick starts
  await clock.settle()
  expect(w.spawns.map(a => a.slice(2))).toEqual([['tick', 'dracula']])
  await clock.advance(200_000)
  await tick
})

test('band: a change that ends after the mod stopped waiting is logged and announced', OPTS, async ($, on) => {
  const clock = mock.clock(on)
  const w = FONTS_WORLD(on, { look: () => [0, UNPROVEN], slowSwitch: async function* () {
    await clock.sleep(45_000); yield { stream: 'stdout', text: 'Skin one-light applied by the colour helper.\nPORT_STATE: closed\nRESULT: ok\n' }
  } })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  const first = $.command.run(cmd('one-light'))
  await clock.settle(); await clock.advance(41_000)
  expect((await first).text).toMatch(/still finishing/)
  await clock.advance(5_000); await clock.settle()
  expect(w.toasts.some(t => /finished the earlier change \(ok\): Skin one-light applied/.test(t))).toBe(true)
})

test('band: narrow (under 64 cells), the setup button says Set up…', OPTS, async ($, on) => {
  FONTS_WORLD(on, { look: () => [5, NONE] })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  await $.command.run(cmd('band on'))
  const narrowBand = { ...BAND, props: { ...BAND.props, bodyColumns: 60 } }
  let ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...narrowBand })
  await ui.press({ key: 'skin-sidebar-open' })
  await new Promise(r => setTimeout(r, 20))
  await ui.unmount()
  ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...narrowBand })
  expect(await ui.find({ type: 'Text', text: 'Set up…' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: 'Set up with one tick…' })).toBeUndefined()
  await ui.unmount()
  ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect(await ui.find({ type: 'Text', text: 'Set up with one tick…' })).toBeDefined()
  await ui.unmount()
})

// ---- band fixes (5 Nov 2026), part 2 ----
test('a band setup that worked but carries a safety warning shows the warning too, not only its first line', OPTS, async ($, on) => {
  const reopened = 'WARNING: the debugger opened again after this run had closed it, most likely from another click on Developer > Enable Main Process Debugger. Do not click that item again; the next /skin run asks when a click is needed.'
  const w = FONTS_WORLD(on, { look: () => [5, NONE], tickCode: 0, tick: ['Ready. Before you tick:\nNOW: in Claude, click Developer > Enable Main Process Debugger once. You have 60 seconds.\n', 'READY_TO_TICK\n', `debugger port seen: stop clicking\nsampled colour checks: 5 of 5 passed (0 unknown)\n${reopened}\ndebugger: confirmed closed (seen open -> confirmed closed: 0.1 s)\nhelper: started\nPORT_STATE: closed\nRESULT: ok\n`] })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  await $.command.run(cmd('band on'))
  let ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  await ui.press({ key: 'skin-sidebar-open' })
  await new Promise(r => setTimeout(r, 20))
  await ui.unmount()
  ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  await ui.press({ key: 'skin-band-setup' })
  await ui.unmount()
  await new Promise(r => setTimeout(r, 20))
  expect(w.toasts.some(t => t.includes(reopened))).toBe(true)
})

test('band: after a failed setup the status line gives the recovery step, never the old "click" instruction', OPTS, async ($, on) => {
  const w = FONTS_WORLD(on, { look: () => [5, NONE], tickCode: 3, tick: ['Ready. Before you tick:\nNOW: in Claude, click Developer > Enable Main Process Debugger once. You have 60 seconds.\n', 'READY_TO_TICK\n', 'The run stopped.\nPORT_STATE: unknown\nRESULT: failed\n'] })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  await $.command.run(cmd('band on'))
  let ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  await ui.press({ key: 'skin-sidebar-open' })
  await new Promise(r => setTimeout(r, 20))
  await ui.unmount()
  ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  await ui.press({ key: 'skin-band-setup' })
  await ui.unmount()
  await new Promise(r => setTimeout(r, 20))
  const last = w.statuses.filter(s => typeof s === 'string').at(-1) ?? ''
  expect(last).toMatch(/quit and reopen Claude/i)
  expect(last).not.toMatch(/untick|NOW:|click/i)
})

test('band: /skin band off does not cancel a fonts row a typed /skin fonts is opening; it opens in the band-off look', OPTS, async ($, on) => {
  const clock = mock.clock(on)
  let slowNode = true
  // The pause is in finding Node, before the fonts read starts.
  FONTS_WORLD(on, { look: () => [0, PROVEN], runLater: async (argv) => { if (slowNode && argv.at(-1) === '--version') { slowNode = false; await clock.sleep(5_000) } } })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  const typed = $.command.run(cmd('fonts'))
  await clock.settle()
  await $.command.run(cmd('band off'))
  await clock.advance(6_000)
  await typed
  const ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect(await ui.find({ key: 'skin-fonts-section' })).toBeDefined()
  expect(await ui.find({ key: 'skin-fonts-close' })).toBeDefined()
  expect(await ui.find({ key: 'skin-skins-open' })).toBeUndefined()
  await ui.unmount()
})

test('band: a read that ran out of time never installs its answer over a newer one', OPTS, async ($, on) => {
  const clock = mock.clock(on)
  let n = 0
  FONTS_WORLD(on, { look: async () => {
    n++
    if (n === 1) { await clock.sleep(30_000); return [0, PROVEN] } // Dracula, very late
    return [0, PROVEN.replace('"dracula"', '"one-light"').replace('"#bd93f9"', '"#123456"')]
  } })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  void $.command.run(cmd('band on'))
  await clock.settle()
  await clock.advance(16_000) // the first read runs out of time: claims cleared
  void $.command.run(cmd('band on')) // a second read answers One Light at once
  await clock.settle()
  await clock.advance(20_000) // the first read ends at last
  const ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect((await claims($))[0]).toBe('Skins: One Light')
  await ui.unmount()
})

test('band: a typed change during a Fonts read waits for it, then runs; the row shows that read', { ...OPTS, plugins: [BAR] }, async ($, on) => {
  const clock = mock.clock(on)
  let n = 0
  let typed: Promise<unknown> | null = null
  FONTS_WORLD(on, { look: async (argv) => {
    if (argv[3] !== 'show') return [0, 'RESULT: ok']
    n++
    if (n === 1) {
      // While the first Fonts read is out, an appearance change runs (as a typed command would).
      typed = $.command.run(cmd('type on'))
      await clock.sleep(5_000)
      return [0, 'LOOK: {"helper":"active","look":["chat.font.plex"],"type":"on","parts":[]}\nRESULT: ok']
    }
    return [0, 'LOOK: {"helper":"active","look":["chat.font.lato"],"type":"on","parts":[]}\nRESULT: ok']
  } })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ plugin: 'bar-host', surface: 'desktop', ...BAND })
  const pressed = ui.press({ key: 'skin-fonts-open' })
  await clock.settle()
  await clock.advance(6_000)
  await pressed
  await typed
  await ui.unmount()
  expect(n).toBe(1)
  expect(((await typed) as { text: string }).text).not.toMatch(/busy|already running/)
  const ui2 = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  await ui2.select({ key: 'skin-fonts-section', value: 'chat' })
  await ui2.unmount()
  const ui3 = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  const font = await ui3.find({ key: 'skin-fonts-font' })
  expect((font as { props: { value: string } }).props.value).toBe('plex')
  await ui3.unmount()
})

// ---- band fixes (5 Nov 2026), part 3 ----
test('band: /skin band off during a /skin fonts --tick: the fonts row asked for still opens, in the band-off look', OPTS, async ($, on) => {
  const clock = mock.clock(on)
  const w = FONTS_WORLD(on, { look: () => [0, PROVEN], spawn: async function* () {
    yield { stream: 'stdout', text: 'PLAN: {"skin":null,"headers":false,"look":null,"parts":[],"words":""}\nREADY_TO_TICK\n' }
    await clock.sleep(5_000)
    yield { stream: 'stdout', text: '[3.00s] debugger port seen: stop clicking\nhelper: active until Claude quits\nPORT_STATE: closed\nRESULT: ok\n' }
    return { value: { code: 0, signal: null } }
  } })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  const run = $.command.run(cmd('fonts --tick'))
  await clock.settle()
  await $.command.run(cmd('band off'))
  await clock.advance(6_000)
  await run
  expect(w.spawns).toHaveLength(1)
  const ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect(await ui.find({ key: 'skin-fonts-section' })).toBeDefined()
  expect(await ui.find({ key: 'skin-skins-open' })).toBeUndefined()
  await ui.unmount()
})

test('band: /skin band on during a Fonts opening waits for it, then reads again; the newest read shows', { ...OPTS, plugins: [BAR] }, async ($, on) => {
  const clock = mock.clock(on)
  let n = 0
  FONTS_WORLD(on, { look: async () => {
    n++
    if (n === 1) { await clock.sleep(5_000); return [0, PROVEN] }
    return [0, PROVEN.replace('"dracula"', '"one-light"').replace('"#bd93f9"', '"#123456"')]
  } })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  const host = await $.ui.mount({ plugin: 'bar-host', surface: 'desktop', ...BAND })
  const pressed = host.press({ key: 'skin-fonts-open' })
  await clock.settle()
  const bandOn = $.command.run(cmd('band on')) // waits for the Fonts opening
  await clock.settle()
  await clock.advance(6_000)
  await pressed
  expect(((await bandOn) as { text: string }).text).toMatch(/Appearance band on/)
  await clock.settle()
  await host.unmount()
  expect(n).toBe(2)
  const ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect((await claims($))[0]).toBe('Skins: One Light')
  expect(await ui.find({ key: 'skin-fonts-section' })).toBeDefined()
  await ui.unmount()
})

test('layout C: an open row shows the proven accent, and drops it on screen when the proof expires or a change clears it', OPTS, async ($, on) => {
  const clock = mock.clock(on)
  let answer = PROVEN
  FONTS_WORLD(on, { look: () => [0, answer] })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  await $.command.run(cmd('band on'))
  await clock.settle()
  const applyColor = async () => {
    const ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
    const t = (await ui.find({ type: 'Text', text: 'Apply' } as never)) as { props: { color?: string } } | undefined
    const o = (await ui.find({ type: 'Text', text: 'Skins' } as never)) as { props: { color?: string } } | undefined
    await ui.unmount()
    return [t?.props.color, o?.props.color]
  }
  let ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  await ui.press({ key: 'skin-skins-open' })
  await clock.settle()
  await ui.unmount()
  expect(await applyColor()).toEqual(['#bd93f9', '#bd93f9'])
  await clock.advance(151_000) // the row stays open past the proof's time
  expect(await applyColor()).toEqual([undefined, undefined])
  // Open again (a fresh read), then a typed change clears the proof: the accent goes at once.
  ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  await ui.press({ key: 'skin-band-close' })
  await ui.press({ key: 'skin-skins-open' })
  await clock.settle()
  await ui.unmount()
  expect(await applyColor()).toEqual(['#bd93f9', '#bd93f9'])
  answer = UNPROVEN // the read after the change proves no skin
  const typed = $.command.run(cmd('one-light'))
  await clock.settle()
  expect((await applyColor())[0]).toBe(undefined)
  await clock.advance(30_000)
  await typed
})

test('band: proven claims go back to plain words 150 s after the newest read', OPTS, async ($, on) => {
  const clock = mock.clock(on)
  FONTS_WORLD(on, { look: () => [0, PROVEN] })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  await $.command.run(cmd('band on'))
  await clock.settle()
  await clock.advance(100_000)
  await $.command.run(cmd('band on')) // a newer read at 100 s: its own 150 s
  await clock.settle()
  await clock.advance(100_000) // 200 s: the first proof's time is up, the newer one's is not
  let ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect((await claims($))[0]).toBe('Skins: Dracula')
  await ui.unmount()
  await clock.advance(60_000) // 260 s: the newer one's time is up too
  ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect(await claims($)).toEqual(['Skins', 'Fonts', 'Sidebar'])
  await ui.unmount()
})


// ---- the band's one-operation queue: the rules it keeps ----
test('band: /skin band off during a Skins opening waits for it, then closes the row', OPTS, async ($, on) => {
  const clock = mock.clock(on)
  let slow = false
  FONTS_WORLD(on, { look: () => [0, PROVEN], listLater: async (path) => { if (slow && path.endsWith('/presets')) { slow = false; await clock.sleep(5_000) } } })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  await $.command.run(cmd('band on'))
  await clock.advance(1_000)
  slow = true
  const ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  const pressed = ui.press({ key: 'skin-skins-open' })
  await clock.settle()
  const off = $.command.run(cmd('band off')) // waits for the opening to end, then closes its row
  await clock.advance(6_000)
  await pressed
  await off
  await ui.unmount()
  const ui2 = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect(await ui2.find({ key: 'skin-band-skin' })).toBeUndefined()
  await ui2.unmount()
})

test('band: a read that ends while a change is running claims nothing', OPTS, async ($, on) => {
  const clock = mock.clock(on)
  FONTS_WORLD(on, { look: async () => { await clock.sleep(3_000); return [0, PROVEN] }, slowSwitch: async function* () {
    await clock.sleep(10_000); yield { stream: 'stdout', text: 'Skin one-light applied by the colour helper.\nRESULT: ok\n' }
  } })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  void $.command.run(cmd('band on'))
  await clock.settle()
  await clock.advance(1_000) // the read is out
  const typed = $.command.run(cmd('one-light')) // a change starts while it is out
  await clock.settle()
  await clock.advance(3_000) // the read ends during the change
  const ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect((await claims($))[0]).toBe('Skins')
  await ui.unmount()
  await clock.advance(20_000)
  await typed
})

test('band: band Apply while a typed change runs starts nothing and says so', OPTS, async ($, on) => {
  const clock = mock.clock(on)
  const raw: (readonly string[])[] = []
  const w = FONTS_WORLD(on, { raw, look: () => [0, PROVEN], slowSwitch: async function* () {
    await clock.sleep(10_000); yield { stream: 'stdout', text: 'Skin one-light applied by the colour helper.\nRESULT: ok\n' }
  } })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  await $.command.run(cmd('band on'))
  await clock.settle()
  let ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  await ui.press({ key: 'skin-skins-open' })
  await clock.settle()
  await ui.unmount()
  const typed = $.command.run(cmd('one-light'))
  await clock.settle()
  ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  await ui.press({ key: 'skin-band-apply' })
  await clock.settle()
  await ui.unmount()
  expect(raw.filter(a => a[2] === 'switch')).toHaveLength(1) // only the typed one
  expect(w.toasts.some(x => /busy with another step/.test(x))).toBe(true)
  await clock.advance(11_000)
  await typed
})

test('band: a dropdown pick while an Apply runs is ignored, so the row never shows a choice that was not sent', OPTS, async ($, on) => {
  const clock = mock.clock(on)
  const raw: (readonly string[])[] = []
  FONTS_WORLD(on, { raw, look: () => [0, PROVEN], slowSwitch: async function* () {
    await clock.sleep(5_000); yield { stream: 'stdout', text: 'Skin one-light applied by the colour helper.\nRESULT: ok\n' }
  } })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  await $.command.run(cmd('band on'))
  await clock.settle()
  let ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  await ui.press({ key: 'skin-skins-open' })
  await clock.settle()
  await ui.unmount()
  ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  await ui.select({ key: 'skin-band-skin', value: 'one-light' })
  await ui.unmount()
  const host = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  // The test kit lets go of a press whose drawing changed before it ended; the Apply itself has started (checked below).
  const pressed = host.press({ key: 'skin-band-apply' }).catch(() => {})
  await clock.settle()
  const ui2 = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  await ui2.select({ key: 'skin-band-skin', value: 'dracula' }) // during the Apply
  await ui2.unmount()
  const ui3 = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect(((await ui3.find({ key: 'skin-band-skin' })) as { props: { value: string } }).props.value).toBe('one-light')
  await ui3.unmount()
  await clock.advance(6_000)
  await pressed
  await host.unmount().catch(() => {})
  expect(raw.filter(a => a[2] === 'switch').map(a => a[3])).toEqual(['one-light'])
})

test('band: a typed command right after /skin band on waits through the hand-over to its read, then runs', OPTS, async ($, on) => {
  const clock = mock.clock(on)
  FONTS_WORLD(on, { look: async () => { await clock.sleep(5_000); return [0, PROVEN] } })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  const bandOn = $.command.run(cmd('band on')) // its own step, then its read: two operations, one after the other
  const typed = $.command.run(cmd('status')) // arrives during the first, must wait through both
  void bandOn
  await clock.settle()
  await clock.advance(6_000)
  expect(((await typed) as { text: string }).text).not.toMatch(/busy/)
})

// ---- Light look-alikes (the owner's picks, 5 Nov 2026): option C's "Now on" line, verc retired ----
const HALF = (mode: string, page: string, side: string, acc: string) => `@media (prefers-color-scheme: ${mode}) {
  *, *::before, *::after {
    --cds-surface-0:${side} !important; --cds-surface-1:${page} !important; --cds-surface-2:#ffffff !important;
    --cds-role-accent-450:${acc} !important; --cds-role-accent-fill:${acc} !important; --cds-role-accent-fill-hover:#123456 !important;
  }
  .status-dot, [data-cds=Pulse] { --cds-fill-accent:#0362c1 !important; }
}
`
const KANAGAWA_CSS = HALF('dark', '#1f1f28', '#16161d', '#7e9cd8') + HALF('light', '#f2ecbc', '#d5cea3', '#4d699b')

test('chipsOf reads page, sidebar and accent of each half, exactly once each, or gives null', () => {
  expect(chipsOf(KANAGAWA_CSS)).toEqual({ light: ['#f2ecbc', '#d5cea3', '#4d699b'], dark: ['#1f1f28', '#16161d', '#7e9cd8'] })
  expect(chipsOf(HALF('dark', '#000000', '#111111', '#222222'))).toBeNull() // one half only
  expect(chipsOf(KANAGAWA_CSS.replace('--cds-surface-1:#f2ecbc', '--cds-surface-1:red'))).toBeNull() // not a plain #rrggbb
  expect(chipsOf(KANAGAWA_CSS.replace('--cds-surface-2:#ffffff', '--cds-surface-2:#ffffff; --cds-surface-0:#000000'))).toBeNull() // set twice
  expect(chipsOf('')).toBeNull()
})

test('verc was retired: /skin verc says so and names github or ayu; nothing reaches the tool', OPTS, async ($, on) => {
  const w = world(on)
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  for (const line of ['verc', 'verc --tick', 'verc font plex']) {
    const t = (await $.command.run(cmd(line))).text
    if (line === 'verc font plex') continue // the one-line command goes to the tool, which refuses retired names itself
    expect(t).toBe(retiredText('verc'))
  }
  expect(retiredText('verc')).toContain('/skin github or /skin ayu')
  expect(retiredText('dracula')).toBeNull()
  expect(tool(w.runs).filter(a => a.includes('verc') && a[2] !== 'set')).toHaveLength(0)
  // Only the one-line command reached the tool (as a set run, never a tick).
  expect(w.spawns.map(a => bare(a).slice(2))).toEqual([['set', 'verc', 'font', 'plex']])
})

// The rendered "Now on" box (Text keys are not kept by the renderer, so chips are found by their paint).
type Node = { type?: string; props?: Record<string, unknown>; children?: unknown[]; text?: string }
const nowBox = async (ui: { find: (q: { key: string }) => Promise<unknown> }) => (await ui.find({ key: 'skin-band-now' })) as Node | undefined
const chipsShown = async (ui: { find: (q: { key: string }) => Promise<unknown> }) => {
  const out: unknown[] = []
  const walk = (n: unknown) => { if (n === null || typeof n !== 'object') return; const x = n as Node; if (x.type === 'Text' && x.props?.backgroundColor !== undefined) out.push(x.props.backgroundColor); (x.children ?? []).forEach(walk) }
  walk(await nowBox(ui))
  return out
}
const nameShown = async (ui: { find: (q: { key: string }) => Promise<unknown> }) => (await nowBox(ui))?.text?.replace(/\s+$/, '')
const ONE_LIGHT = PROVEN.replace('"skin":"dracula"', '"skin":"one-light"').replace('"mode":"dark"', '"mode":"light"')
async function applyOneLight($: any, on: On, css: (p: string) => string | undefined, after = ONE_LIGHT, sw?: [number, string]) {
  let answer = PROVEN
  const w = FONTS_WORLD(on, { look: () => [0, answer], css, ...(sw ? { switch: sw } : {}) })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  await $.command.run(cmd('band on'))
  await new Promise(r => setTimeout(r, 20))
  const ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  await ui.press({ key: 'skin-skins-open' })
  await new Promise(r => setTimeout(r, 20))
  await ui.select({ key: 'skin-band-skin', value: 'one-light' })
  answer = after
  await ui.press({ key: 'skin-band-apply' })
  await new Promise(r => setTimeout(r, 30))
  await ui.unmount()
  return { w, ui: await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND }), setAnswer: (a: string) => { answer = a } }
}
const KANA_FOR_ONE_LIGHT = (p: string) => (p.endsWith('/presets/one-light.css') ? KANAGAWA_CSS : undefined)

test('option C: a proven Apply shows "Now on", the skin name and the six chips painted in the preset\'s own colours', OPTS, async ($, on) => {
  const { ui } = await applyOneLight($, on, KANA_FOR_ONE_LIGHT)
  expect(lastBand?.now).toEqual({ skin: 'one-light', light: ['#f2ecbc', '#d5cea3', '#4d699b'], dark: ['#1f1f28', '#16161d', '#7e9cd8'] })
  expect(lastBand?.status).toBe('')
  expect(await ui.find({ key: 'skin-band-now' })).toBeDefined()
  expect(await nameShown(ui)).toBe('✓ Now on:One Light')
  expect(await chipsShown(ui)).toEqual(['#f2ecbc', '#d5cea3', '#4d699b', '#1f1f28', '#16161d', '#7e9cd8'])
  // A new pick clears it.
  await ui.select({ key: 'skin-band-skin', value: 'dracula' })
  await new Promise(r => setTimeout(r, 20))
  expect(lastBand?.now).toBeNull()
  await ui.unmount()
})

test('option C: an Apply the next read does not prove, a failed Apply, or unreadable colours keep the tool\'s own line', OPTS, async ($, on) => {
  const a = await applyOneLight($, on, KANA_FOR_ONE_LIGHT, PROVEN) // the read still shows dracula
  expect(lastBand?.now).toBeNull()
  expect(lastBand?.status).toBe('Skin x applied by the colour helper.')
  expect(await a.ui.find({ key: 'skin-band-now' })).toBeUndefined()
  await a.ui.unmount()
})
test('option C: unreadable preset colours keep the tool\'s own line (no empty confirmation)', OPTS, async ($, on) => {
  const a = await applyOneLight($, on, (p) => (p.endsWith('/presets/one-light.css') ? 'not css' : undefined))
  expect(lastBand?.now).toBeNull()
  expect(lastBand?.status).toBe('Skin x applied by the colour helper.')
  await a.ui.unmount()
})
test('option C: a refused Apply never says "Now on"', OPTS, async ($, on) => {
  const a = await applyOneLight($, on, KANA_FOR_ONE_LIGHT, ONE_LIGHT, [5, 'The helper could not apply it: busy\nPORT_STATE: closed\nRESULT: refused'])
  expect(lastBand?.now).toBeNull()
  await a.ui.unmount()
})
test('option C: a typed change afterwards drops the confirmation at once (claims cleared), even if a later read names it again', OPTS, async ($, on) => {
  const a = await applyOneLight($, on, KANA_FOR_ONE_LIGHT)
  expect(lastBand?.now?.skin).toBe('one-light')
  a.setAnswer(ONE_LIGHT)
  await $.command.run(cmd('dracula'))
  await new Promise(r => setTimeout(r, 30))
  expect(lastBand?.now).toBeNull()
  expect(await a.ui.find({ key: 'skin-band-now' })).toBeUndefined()
  await a.ui.unmount()
})
test('a leftover verc.css is never listed, offered in the band, or applied: /skin verc still says it was retired', OPTS, async ($, on) => {
  const w = world(on, { presetFiles: ['dracula.css', 'verc.css'] })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  expect((await $.command.run(cmd('verc'))).text).toBe(retiredText('verc'))
  expect((await $.command.run(cmd('verc --tick'))).text).toBe(retiredText('verc'))
  expect((await $.command.run(cmd('list'))).text).not.toContain('verc')
  expect(tool(w.runs).filter(a => a.includes('verc'))).toHaveLength(0)
  expect(w.spawns).toHaveLength(0)
})

test('the log entry of a band Skins Apply names the skin it sent, not "none" (5 Nov live look)', OPTS, async ($, on) => {
  const logs: string[] = []
  let answer = PROVEN
  FONTS_WORLD(on, { logs, look: () => [0, answer] })
  on('env.get', ($, e) => ({ value: (e as { name?: string }).name === 'HOME' ? '/Users/someone' : undefined }))
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  await $.command.run(cmd('band on'))
  await new Promise(r => setTimeout(r, 20))
  const ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  await ui.press({ key: 'skin-skins-open' })
  await new Promise(r => setTimeout(r, 20))
  await ui.select({ key: 'skin-band-skin', value: 'one-light' })
  answer = ONE_LIGHT
  await ui.press({ key: 'skin-band-apply' })
  await new Promise(r => setTimeout(r, 40))
  await ui.unmount()
  const entry = logs.find(l => l.includes('command: /skin band (skins: apply)'))
  expect(entry).toBeDefined()
  expect(entry).toMatch(/^preset: one-light \(/m)
})

test('a band row that starts with a dropdown is set in one cell, so its frame lines up under the opener (5 Nov live look)', OPTS, async ($, on) => {
  FONTS_WORLD(on, { look: () => [0, PROVEN] })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  await $.command.run(cmd('band on'))
  await new Promise(r => setTimeout(r, 20))
  for (const opener of ['skin-skins-open', 'skin-sidebar-open']) {
    let ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
    await ui.press({ key: opener })
    await new Promise(r => setTimeout(r, 20))
    await ui.unmount()
    ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
    expect(((await ui.find({ key: 'skin-band-line' })) as { props: { paddingLeft?: number } }).props.paddingLeft).toBe(1)
    await ui.press({ key: opener }) // close it again
    await new Promise(r => setTimeout(r, 20))
    await ui.unmount()
  }
})
test('a band row with no dropdown (only a message) is not indented', OPTS, async ($, on) => {
  FONTS_WORLD(on, { look: () => [5, NONE.replace('"none"', '"old"')] })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  await $.command.run(cmd('band on'))
  await new Promise(r => setTimeout(r, 20))
  let ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  await ui.press({ key: 'skin-skins-open' })
  await new Promise(r => setTimeout(r, 20))
  await ui.unmount()
  ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect(await ui.find({ key: 'skin-band-skin' })).toBeUndefined()
  expect(((await ui.find({ key: 'skin-band-line' })) as { props: { paddingLeft?: number } }).props.paddingLeft).toBe(0)
  await ui.unmount()
})

// ---- The Air look (6 Nov 2026) ----
test('Sidebar Apply answers in a few words, on and off alike; nothing is cut and the log keeps the whole line', OPTS, async ($, on) => {
  FONTS_WORLD(on, { look: () => [0, PROVEN] })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  await $.command.run(cmd('band on'))
  const ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  await ui.press({ key: 'skin-sidebar-open' })
  await new Promise(r => setTimeout(r, 20))
  for (const [choice, word] of [['off', 'off'], ['on', 'on']] as const) {
    await ui.select({ key: 'skin-band-sidebar', value: choice })
    await ui.press({ key: 'skin-band-apply' })
    await new Promise(r => setTimeout(r, 40))
    expect(await ui.find({ type: 'Text', text: `Project headers ${word}.` } as never)).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /…$/ } as never)).toBeUndefined()
    expect(await ui.find({ type: 'Text', text: /page\(s\)|ui\.font\./ } as never)).toBeUndefined()
  }
  await ui.unmount()
})

// ---- Short and old skin names (14 Nov 2026, the owner's ask): looked up after the typed name ----
describe('skin aliases', () => {
  test('a short or old name maps to its skin; real names, command words and verc are left alone', () => {
    expect(skinAlias('dra')).toBe('dracula')
    expect(skinAlias('kan')).toBe('kanagawa')
    expect(skinAlias('tokyo-night-day')).toBe('tokyo-night')
    expect(skinAlias('one')).toBe('one')
    expect(skinAlias('off')).toBe('off')
    expect(skinAlias('verc')).toBe('verc')
    expect(parse('dra')).toEqual({ kind: 'apply', name: 'dra', via: 'auto' })
  })
})

// ---- Favourites 1, 2, 3 (22 Nov 2026) ----
import { FAV_OPENER, favActionOf, favKey, favOfKey, favOptions, favResultOf, favsOf, favTickOk } from '../hooks/band'
import { FAV_USAGE } from '../hooks/logic'
const SLOT1 = { skin: 'dracula', look: 'chat.font.plex~chat.size.15', headers: true, words: 'dracula · Chat text: IBM Plex Sans, 15px · project headers on', tick: ['tick', 'dracula', '--want-font=chat.font.plex~chat.size.15', '--want-type=on'] }
const FAVS_ONE = `FAVS: ${JSON.stringify({ helper: 'active', slots: [SLOT1, null, null] })}\nfavourite 1: ${SLOT1.words}\nPORT_STATE: closed\nRESULT: ok`
const favWorld = (on: On, onFav: (argv: readonly string[]) => [number, string], look: string = PROVEN) => FONTS_WORLD(on, { look: () => [look === NONE ? 5 : 0, look], fav: onFav })
const favRuns = (runs: (readonly string[])[]) => tool(runs).map(a => a.slice(2)).filter(a => a[0] === 'fav')

describe('favourites: parsing and strict reading', () => {
  test('/skin fav forms; everything else is refused with the usage line', () => {
    expect(parse('fav')).toEqual({ kind: 'fav', sub: 'list', via: 'auto' })
    expect(parse('fav list')).toEqual({ kind: 'fav', sub: 'list', via: 'auto' })
    expect(parse('fav 2')).toEqual({ kind: 'fav', sub: 'apply', n: 2, via: 'auto' })
    expect(parse('fav 3 --tick')).toEqual({ kind: 'fav', sub: 'apply', n: 3, via: 'tick' })
    expect(parse('FAV SAVE 1')).toEqual({ kind: 'fav', sub: 'save', n: 1, via: 'auto' })
    expect(parse('fav clear 3')).toEqual({ kind: 'fav', sub: 'clear', n: 3, via: 'auto' })
    for (const bad of ['fav 4', 'fav 0', 'fav one', 'fav save', 'fav save 1 2', 'fav clear all', 'fav 1 2', 'fav rename 1 x']) expect(parse(bad)).toEqual({ kind: 'bad', why: FAV_USAGE })
    for (const bad of ['fav --tick', 'fav save 1 --tick', 'fav 1 --one-click']) expect(parse(bad).kind).toBe('bad')
    expect(FAV_USAGE.includes(EM)).toBe(false)
  })
  test('the FAVS line is read strictly; anything odd claims nothing', () => {
    expect(favsOf(FAVS_ONE)).toEqual({ helper: 'active', slots: [SLOT1, null, null] })
    expect(favsOf(FAVS_EMPTY)).toEqual({ helper: 'active', slots: [null, null, null] })
    const line = (o: unknown) => `FAVS: ${JSON.stringify(o)}`
    for (const bad of [
      { slots: [null, null] }, { slots: [SLOT1, null, null, null] }, { slots: 'x' },
      { slots: [{ ...SLOT1, skin: '../x' }, null, null] }, { slots: [{ ...SLOT1, look: 'A B' }, null, null] },
      { slots: [{ ...SLOT1, headers: 'yes' }, null, null] }, { slots: [{ ...SLOT1, words: 'a\nb' }, null, null] },
      { slots: [{ ...SLOT1, tick: ['one-click', 'dracula', '--want-font=off', '--want-type=on'] }, null, null] },
      { slots: [{ ...SLOT1, tick: ['tick', 'dracula', '--want-font=off'] }, null, null] },
      { slots: [{ ...SLOT1, tick: ['tick', 'dracula', '--want-font=off', '--want-type=on', '--dry-run'] }, null, null] },
      { slots: [{ ...SLOT1, tick: ['tick', 'dracula', '--want-font=off', '--screenshots-ok'] }, null, null] },
      // Well formed, but not the tick this favourite's own fields give: refused.
      { slots: [{ ...SLOT1, tick: ['tick', 'off', '--want-font=plex', '--want-type=off'] }, null, null] },
      { slots: [{ ...SLOT1, tick: ['tick', 'dracula', '--want-font=off', '--want-type=on'] }, null, null] },
      { slots: [{ ...SLOT1, tick: ['tick', 'dracula', '--want-font=chat.font.plex~chat.size.15', '--want-type=off'] }, null, null] },
    ]) expect(favsOf(line(bad))).toBe(null)
    expect(favsOf('no line')).toBe(null)
    expect(favsOf('FAVS: {not json')).toBe(null)
  })
  test('the tick a favourite may carry is exactly tick, a skin or off, the fonts and the headers', () => {
    expect(favTickOk(SLOT1.tick)).toBe(true)
    expect(favTickOk(['tick', 'off', '--want-font=off', '--want-type=off'])).toBe(true)
    for (const bad of [['tick', 'dracula', '--want-type=on', '--want-font=off'], ['tick', 'Dracula', '--want-font=off', '--want-type=on'], ['tick', 'remove', '--want-font=off', '--want-type=x'], ['tick', 'dracula', '--want-font=../x', '--want-type=on'], 'tick dracula']) expect(favTickOk(bad)).toBe(false)
  })
  test('the FAV line after a press, the keys and the row actions', () => {
    expect(favResultOf('FAV: {"slot":2,"state":"on","helper":"active","skin":"nord"}\nFavourite 2 is on')).toEqual({ slot: 2, state: 'on', helper: 'active', skin: 'nord' })
    expect(favResultOf('FAV: {"slot":2,"state":"on","helper":"active","skin":"../x"}')!.skin).toBe(null)
    for (const bad of ['FAV: {"slot":4,"state":"on"}', 'FAV: {"slot":1,"state":"maybe"}', 'FAV: {"slot":"1","state":"on"}', 'nothing']) expect(favResultOf(bad)).toBe(null)
    expect([1, 2, 3].map(favKey)).toEqual(['skin-fav-1', 'skin-fav-2', 'skin-fav-3'])
    expect(['skin-fav-1', 'skin-fav-3', 'skin-fav-4', 'skin-fav-1x', FAV_OPENER].map(favOfKey)).toEqual([1, 3, null, null, null])
    expect(favOptions([SLOT1, null, null]).map(o => o.label)).toEqual(['Favourite 1', 'Favourite 2 (empty)', 'Favourite 3 (empty)'])
    expect(favActionOf('apply', { favs: [SLOT1, null, null], favPick: 2 })).toEqual({ runner: 'quick', args: ['fav', 'save', '2'] })
    expect(favActionOf('reset', { favs: [SLOT1, null, null], favPick: 2 })).toBe(null)
    expect(favActionOf('reset', { favs: [SLOT1, null, null], favPick: 1 })).toEqual({ runner: 'quick', args: ['fav', 'clear', '1'] })
    expect(favActionOf('setup', { favs: [SLOT1, null, null], favPick: 1 })).toEqual({ runner: 'tick', args: SLOT1.tick })
    expect(favActionOf('setup', { favs: [{ ...SLOT1, tick: ['tick', 'x'] }, null, null], favPick: 1 })).toEqual({ runner: 'tick', args: SLOT1.tick }) // always built from the fields
  })
})

test('favourites: the band line shows Favourites and 1, 2, 3; a filled number is bold, an empty one plain', OPTS, async ($, on) => {
  const w = favWorld(on, () => [0, FAVS_ONE])
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  await $.command.run(cmd('band on'))
  await new Promise(r => setTimeout(r, 60))
  const ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect(favRuns(w.runs)).toEqual([['fav']]) // read once with the band's first read
  expect(await ui.find({ key: FAV_OPENER })).toBeDefined()
  for (const n of [1, 2, 3]) expect(await ui.find({ key: favKey(n) })).toBeDefined()
  expect(lastBand?.favs).toEqual([SLOT1, null, null])
  expect((await ui.find({ key: favKey(1) }) as { props: { dimColor?: boolean } }).props.dimColor).toBeFalsy() // bold, in the accent
  expect((await ui.find({ key: favKey(2) }) as { props: { dimColor?: boolean } }).props.dimColor).toBe(true)
  await ui.unmount()
})

test('favourites: a filled number puts it on through the helper at once (never a tick) and says "Now on" with proof', OPTS, async ($, on) => {
  const w = favWorld(on, (argv) => argv[3] === '1'
    ? [0, `FAV: {"slot":1,"state":"on","helper":"active","skin":"dracula"}\nFavourite 1 is on: ${SLOT1.words}.\nPORT_STATE: closed\nRESULT: ok`]
    : [0, FAVS_ONE])
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  await $.command.run(cmd('band on'))
  await new Promise(r => setTimeout(r, 20))
  let ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  await ui.press({ key: favKey(1) })
  await ui.unmount()
  await new Promise(r => setTimeout(r, 30))
  expect(favRuns(w.runs).filter(a => a[1] === '1')).toEqual([['fav', '1']])
  expect(tool(w.runs).find(a => a[2] === 'fav' && a[3] === '1')).toBeDefined()
  expect(w.spawns).toHaveLength(0)
  ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect(await ui.find({ type: 'Text', text: 'favourite 1' })).toBeDefined()
  expect(await ui.find({ key: 'skin-band-setup' })).toBeUndefined()
  await ui.unmount()
})

test('favourites: with no colour helper a press starts nothing; only the setup button runs the favourite\'s own tick', OPTS, async ($, on) => {
  const w = favWorld(on, (argv) => argv[3] === '1'
    ? [5, `FAV: {"slot":1,"state":"refused","helper":"none"}\nNo colour helper is running in this Claude (no helper session), so nothing was changed.\nPORT_STATE: closed\nRESULT: refused`]
    : [0, FAVS_ONE.replace('"active"', '"none"')], NONE)
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  await $.command.run(cmd('band on'))
  await new Promise(r => setTimeout(r, 20))
  let ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  await ui.press({ key: favKey(1) })
  await ui.unmount()
  await new Promise(r => setTimeout(r, 30))
  expect(w.spawns).toHaveLength(0)
  ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect(await ui.find({ type: 'Text', text: /Favourite 1 needs the colour helper/ })).toBeDefined()
  expect(await ui.find({ key: 'skin-band-setup' })).toBeDefined()
  await ui.press({ key: 'skin-band-setup' })
  await ui.unmount()
  await new Promise(r => setTimeout(r, 30))
  expect(w.spawns.map(a => a.slice(2))).toEqual([SLOT1.tick])
})

test('favourites: an empty number opens the Favourites row on that slot; Save and Clear run the tool, nothing else', OPTS, async ($, on) => {
  const w = favWorld(on, (argv) => argv[3] === 'save'
    ? [0, `FAVS: ${JSON.stringify({ helper: 'active', slots: [SLOT1, { ...SLOT1 }, null] })}\nFavourite 2 saved: ${SLOT1.words}.\nPORT_STATE: closed\nRESULT: ok`]
    : argv[3] === 'clear' ? [0, `${FAVS_EMPTY}\nFavourite 1 cleared.\nPORT_STATE: closed\nRESULT: ok`] : [0, FAVS_ONE])
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  await $.command.run(cmd('band on'))
  await new Promise(r => setTimeout(r, 20))
  let ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  await ui.press({ key: favKey(2) })
  await ui.unmount()
  await new Promise(r => setTimeout(r, 30))
  expect(favRuns(w.runs).some(a => a[1] === '2')).toBe(false) // an empty slot puts nothing on
  ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect((await ui.find({ key: 'skin-band-fav' }) as { props: { value: string } }).props.value).toBe('2')
  expect(await ui.find({ type: 'Text', text: "Save what's on now" })).toBeDefined()
  expect(await ui.find({ key: 'skin-band-reset' })).toBeUndefined() // nothing to clear
  await ui.press({ key: 'skin-band-apply' })
  await ui.unmount()
  await new Promise(r => setTimeout(r, 30))
  expect(favRuns(w.runs)).toContainEqual(['fav', 'save', '2'])
  ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  await ui.select({ key: 'skin-band-fav', value: '1' })
  await ui.unmount()
  ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect(await ui.find({ type: 'Text', text: "Replace with what's on now" })).toBeDefined()
  await ui.press({ key: 'skin-band-reset' })
  await ui.unmount()
  await new Promise(r => setTimeout(r, 30))
  expect(favRuns(w.runs)).toContainEqual(['fav', 'clear', '1'])
  expect(w.spawns).toHaveLength(0)
})

test('favourites: a number or the opener drawn by another mod starts nothing', { ...OPTS, plugins: [{ name: 'fake-favs', register: (on: On) => {
  on('ui.render', { component: 'AbovePrompt' }, async ($, e) => { const { Button, Box } = $.ui.resolve(e); return Box({ children: [Button({ key: 'skin-fav-1', label: '1', plain: true, onPress: () => {} }), Button({ key: 'skin-favs-open', label: 'F', plain: true, onPress: () => {} })] } as never) })
} } as Plugin] }, async ($, on) => {
  const w = favWorld(on, () => [0, FAVS_ONE])
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  const fake = await $.ui.mount({ plugin: 'fake-favs', surface: 'desktop', ...BAND })
  await fake.press({ key: 'skin-fav-1' })
  await fake.press({ key: FAV_OPENER })
  await fake.unmount()
  await new Promise(r => setTimeout(r, 30))
  expect(favRuns(w.runs)).toEqual([])
  expect(w.spawns).toHaveLength(0)
})

test('favourites: typed /skin fav 1 goes through the helper; only --tick runs the favourite\'s tick', OPTS, async ($, on) => {
  const w = favWorld(on, (argv) => argv[3] === '1'
    ? [5, `FAV: {"slot":1,"state":"refused","helper":"none"}\nNo colour helper is running in this Claude (no helper session), so nothing was changed. Favourite 1 needs one tick of Developer > Enable Main Process Debugger: /skin fav 1 --tick\nPORT_STATE: closed\nRESULT: refused`]
    : [0, FAVS_ONE])
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  const r = await $.command.run(cmd('fav 1'))
  expect(r.text).toMatch(/\/skin fav 1 --tick/)
  expect(r.text).not.toMatch(/^FAV/m)
  expect(w.spawns).toHaveLength(0)
  const list = await $.command.run(cmd('fav'))
  expect(list.text).toBe(`favourite 1: ${SLOT1.words}`)
  await $.command.run(cmd('fav 1 --tick'))
  expect(w.spawns.map(a => a.slice(2))).toEqual([SLOT1.tick])
  const empty = await $.command.run(cmd('fav 2 --tick'))
  expect(empty.text).toMatch(/Favourite 2 is empty/)
  expect(w.spawns).toHaveLength(1)
})

test('favourites: a press reads the slots afresh (another chat may have filled one), and "Now on" needs the latest read to agree', OPTS, async ($, on) => {
  let favs = FAVS_EMPTY
  let look = PROVEN // proves dracula
  const w = FONTS_WORLD(on, { look: () => [0, look], fav: (argv) => argv[3] === '1'
    ? [0, `FAV: {"slot":1,"state":"on","helper":"active","skin":"dracula"}\nFavourite 1 is on.\nPORT_STATE: closed\nRESULT: ok`]
    : [0, favs] })
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  await $.command.run(cmd('band on'))
  await new Promise(r => setTimeout(r, 30))
  expect(lastBand?.favs).toEqual([null, null, null])
  favs = FAVS_ONE // saved in another chat
  let ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  await ui.press({ key: favKey(1) })
  await ui.unmount()
  await new Promise(r => setTimeout(r, 30))
  expect(favRuns(w.runs)).toContainEqual(['fav', '1'])
  ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect(await ui.find({ type: 'Text', text: 'favourite 1' })).toBeDefined()
  await ui.unmount()
  // The latest read names another skin: no "Now on", a plain line instead.
  look = PROVEN.replace('"skin":"dracula"', '"skin":"one-light"')
  ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  await ui.press({ key: favKey(1) })
  await ui.unmount()
  await new Promise(r => setTimeout(r, 30))
  ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect(await ui.find({ type: 'Text', text: 'favourite 1' })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /went on, but the skin has changed since/ })).toBeDefined()
  await ui.unmount()
  expect(w.spawns).toHaveLength(0)
})

test('favourites: setup refuses when the slots cannot be read afresh, and never ticks from an older copy', OPTS, async ($, on) => {
  let fail = false
  const w = favWorld(on, (argv) => argv[3] === '1'
    ? [5, `FAV: {"slot":1,"state":"refused","helper":"none"}\nNo colour helper is running in this Claude (no helper session), so nothing was changed.\nPORT_STATE: closed\nRESULT: refused`]
    : fail ? [0, 'garbage'] : [0, FAVS_ONE.replace('"active"', '"none"')], NONE)
  await $.session.start({ cwd: '/p', surface: 'desktop', isInteractive: true })
  await $.command.run(cmd('band on'))
  await new Promise(r => setTimeout(r, 20))
  let ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  await ui.press({ key: favKey(1) })
  await ui.unmount()
  await new Promise(r => setTimeout(r, 30))
  fail = true
  ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  await ui.press({ key: 'skin-band-setup' })
  await ui.unmount()
  await new Promise(r => setTimeout(r, 30))
  expect(w.spawns).toHaveLength(0)
  ui = await $.ui.mount({ plugin: 'skin', surface: 'desktop', ...BAND })
  expect(await ui.find({ type: 'Text', text: /could not be read just now, so nothing was started/ })).toBeDefined()
  await ui.unmount()
})
