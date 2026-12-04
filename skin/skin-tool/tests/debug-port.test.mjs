// 3 Dec 2026: newer Claude (18.19841.1) opens its debugger on 6665, older Claude on 9229. Every check looks at both.
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createServer } from 'node:net'
import { DEBUG_PORTS, LSOF_PORT_ARG, portOfNames, probeDebugPorts, guardScript, portState } from '../skin-lib.mjs'

test('both ports, newest first, in one lsof argument', () => {
  assert.deepEqual(DEBUG_PORTS, [6665, 9229])
  assert.equal(LSOF_PORT_ARG, '-iTCP:6665,9229')
  const g = guardScript()
  assert.ok(g.includes('-iTCP:6665,9229 -sTCP:LISTEN') && !/-iTCP:9229 /.test(g), 'the guardian checks both ports')
})

test('portOfNames: exactly one known port, else null', () => {
  assert.equal(portOfNames(['127.0.0.1:6665']), 6665)
  assert.equal(portOfNames(['127.0.0.1:9229']), 9229)
  assert.equal(portOfNames(['127.0.0.1:6665', '127.0.0.1:9229']), null, 'both at once is refused')
  assert.equal(portOfNames(['127.0.0.1:1234']), null)
  assert.equal(portOfNames([]), null)
  assert.equal(portOfNames(undefined), null)
})

test('probeDebugPorts: open names the port; closed only when every port refuses', async () => {
  const fake = (states) => async ({ port }) => ({ state: states[port] })
  assert.deepEqual(await probeDebugPorts({ probe: fake({ 6665: 'closed', 9229: 'closed' }) }), { state: 'closed' })
  assert.deepEqual(await probeDebugPorts({ probe: fake({ 6665: 'open', 9229: 'closed' }) }), { state: 'open', port: 6665 })
  assert.deepEqual(await probeDebugPorts({ probe: fake({ 6665: 'closed', 9229: 'open' }) }), { state: 'open', port: 9229 })
  assert.deepEqual(await probeDebugPorts({ probe: fake({ 6665: 'unknown', 9229: 'closed' }) }), { state: 'unknown' })
  assert.deepEqual(await probeDebugPorts({ probe: fake({ 6665: 'unknown', 9229: 'open' }) }), { state: 'open', port: 9229 })
})

// The real lsof: a comma list answers 0 when one port listens and the other does not (separate -i options answer 1).
test('real lsof with the comma list: open when one port listens, closed when none', async (ctx) => {
  const lsof = (arg) => { const r = spawnSync('/usr/sbin/lsof', ['-nP', arg, '-sTCP:LISTEN'], { encoding: 'utf8' }); return portState({ status: r.status, error: r.error, stdout: r.stdout, stderr: r.stderr }) }
  const s = createServer()
  await new Promise((res) => s.listen(0, '127.0.0.1', res))
  const port = s.address().port
  try {
    const free = DEBUG_PORTS.find((p) => lsof(`-iTCP:${p}`).state === 'closed')
    if (free === undefined) return ctx.skip('both debugger ports are in use right now')
    assert.equal(lsof(`-iTCP:${free},${port}`).state, 'open')
  } finally { s.close() }
  const after = lsof(LSOF_PORT_ARG).state
  assert.ok(after === 'closed' || after === 'open', 'a clear answer either way')
})

// The built-in fetch and WebSocket refuse 6665 to 6669 ("bad port"). getJson and InspectorSocket must not, and must speak
// to a real Node inspector: listing, a small answer, a large one (over 64 KB, so the long frame form), and a clean close.
test('live: getJson and InspectorSocket reach a real Node inspector on a blocked port', async (ctx) => {
  const { spawn } = await import('node:child_process')
  const { getJson, InspectorSocket } = await import('../skin-lib.mjs')
  const port = 6667
  const child = spawn(process.execPath, [`--inspect=127.0.0.1:${port}`, '-e', 'setInterval(() => {}, 1000)'], { stdio: ['ignore', 'ignore', 'pipe'] })
  try {
    const ready = await new Promise((res) => { let e = ''; child.stderr.on('data', (d) => { e += d; if (e.includes('Debugger listening')) res(true) }); setTimeout(() => res(false), 5000) })
    if (!ready) return ctx.skip(`port ${port} could not be used for a stand-in inspector`)
    await assert.rejects(fetch(`http://127.0.0.1:${port}/json/list`), 'the built-in fetch still refuses this port (why the clients exist)')
    const list = await getJson(`http://127.0.0.1:${port}/json/list`)
    assert.equal(list.length, 1)
    assert.equal(list[0].type, 'node')
    const ws = new InspectorSocket(list[0].webSocketDebuggerUrl)
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('no open')) })
    const replies = new Map()
    ws.onmessage = (ev) => { const m = JSON.parse(ev.data); if (m.id) replies.get(m.id)?.(m) }
    const ask = (id, expression) => new Promise((res) => { replies.set(id, res); ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, returnByValue: true } })) })
    assert.equal((await ask(1, '6 * 7')).result.result.value, 42)
    assert.equal((await ask(2, "'x'.repeat(200000)")).result.result.value.length, 200000)
    assert.equal((await ask(3, `'${'y'.repeat(70000)}'.length`)).result.result.value, 70000, 'a long request (over 64 KB) is framed right')
    const closed = new Promise((res) => { ws.onclose = res })
    ws.close()
    await closed
    assert.equal(ws.readyState, 3)
  } finally { child.kill() }
})

test('InspectorSocket refuses a server that does not complete the WebSocket handshake', async () => {
  const { InspectorSocket } = await import('../skin-lib.mjs')
  const s = createServer((c) => { c.on('data', () => c.end('HTTP/1.1 200 OK\r\nContent-Length: 0\r\n\r\n')) })
  await new Promise((res) => s.listen(0, '127.0.0.1', res))
  try {
    const ws = new InspectorSocket(`ws://127.0.0.1:${s.address().port}/x`)
    let opened = false
    await new Promise((res) => { ws.onopen = () => { opened = true }; ws.onerror = res; setTimeout(res, 2000) })
    assert.equal(opened, false)
  } finally { s.closeAllConnections?.(); s.close() }
})

// Newer Claude names the item "Enable Main Process Debugger (localhost:6665)": every lookup matches the start of the name.
test('the menu item is found by the start of its name, never by the exact old name', async () => {
  const { readFileSync } = await import('node:fs')
  const skin = readFileSync(new URL('../skin.mjs', import.meta.url), 'utf8')
  const auto = readFileSync(new URL('../skin-auto.mjs', import.meta.url), 'utf8')
  assert.ok(!skin.includes("it.label === 'Enable Main Process Debugger'"), 'no exact label match in skin.mjs')
  assert.equal((skin.match(/it\.label\.startsWith\('Enable Main Process Debugger'\)/g) ?? []).length, 2)
  assert.ok(!auto.includes('click menu item "Enable Main Process Debugger"'), 'no exact AppleScript click')
  assert.equal((auto.match(/whose name starts with "Enable Main Process Debugger"\)/g) ?? []).length, 2)
})

// A fake WebSocket server: completes the handshake properly, then sends the given raw bytes (optionally one byte at a time).
async function fakeWs(frames, { byteByByte = false } = {}) {
  const { createHash } = await import('node:crypto')
  const s = createServer((c) => {
    let head = ''
    c.on('data', (d) => {
      head += d.toString('latin1')
      if (!head.includes('\r\n\r\n')) return
      const key = /Sec-WebSocket-Key: (.+)\r\n/.exec(head)[1]
      const accept = createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')
      head = ''
      const all = Buffer.concat([Buffer.from(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`), ...frames])
      if (!byteByByte) { c.write(all); return }
      let i = 0
      const t = setInterval(() => { if (i >= all.length || c.destroyed) { clearInterval(t); return } c.write(all.subarray(i, i + 1)); i++ }, 0)
    })
    c.on('error', () => {})
  })
  await new Promise((res) => s.listen(0, '127.0.0.1', res))
  return s
}
const frame = (b0, payload) => Buffer.concat([Buffer.from([b0, payload.length]), Buffer.from(payload)])
async function collect(s, ms = 1500) {
  const { InspectorSocket } = await import('../skin-lib.mjs')
  const ws = new InspectorSocket(`ws://127.0.0.1:${s.address().port}/x`)
  const got = { open: 0, error: 0, close: 0, messages: [] }
  ws.onopen = () => got.open++; ws.onerror = () => got.error++; ws.onmessage = (e) => got.messages.push(e.data)
  await new Promise((res) => { ws.onclose = () => { got.close++; res() }; setTimeout(() => { ws.close(); setTimeout(res, 50) }, ms) })
  s.close()
  return got
}

test('InspectorSocket: a fragmented message arriving one byte at a time is joined into one', async () => {
  const s = await fakeWs([frame(0x01, 'hel'), frame(0x80, 'lo'), frame(0x81, '!')], { byteByByte: true })
  const got = await collect(s, 800)
  assert.deepEqual(got.messages, ['hello', '!'])
  assert.equal(got.open, 1)
})

test('InspectorSocket: bad frames end the connection without a message', async () => {
  for (const [why, bytes] of [
    ['a masked frame from the server', Buffer.from([0x81, 0x81, 1, 2, 3, 4, 0x41])],
    ['a continuation of nothing', frame(0x80, 'x')],
    ['a new message inside an unfinished one', Buffer.concat([frame(0x01, 'a'), frame(0x81, 'b')])],
    ['a fragmented ping', frame(0x09, 'p')],
    ['an unknown opcode', frame(0x83, 'x')],
  ]) {
    const got = await collect(await fakeWs([bytes]))
    assert.deepEqual(got.messages, [], why)
    assert.equal(got.close, 1, why)
  }
})

test('InspectorSocket: a hang-up during the handshake fires onerror once, then onclose', async () => {
  const s = createServer((c) => c.end())
  await new Promise((res) => s.listen(0, '127.0.0.1', res))
  const got = await collect(s)
  assert.equal(got.open, 0)
  assert.equal(got.error, 1)
  assert.equal(got.close, 1)
})

test('InspectorSocket refuses anything but a loopback ws: address', async () => {
  const { InspectorSocket } = await import('../skin-lib.mjs')
  assert.throws(() => new InspectorSocket('ws://192.168.1.5:6665/x'), /loopback/)
  assert.throws(() => new InspectorSocket('ws://example.com:6665/x'), /loopback/)
  assert.throws(() => new InspectorSocket('wss://127.0.0.1:6665/x'), /ws:/)
})

test('handshakeOk: 101, Upgrade, Connection, the exact key, and no extension or subprotocol', async () => {
  const { handshakeOk } = await import('../skin-lib.mjs')
  const base = ['HTTP/1.1 101 Switching Protocols', 'Upgrade: websocket', 'Connection: Upgrade', 'Sec-WebSocket-Accept: K']
  assert.equal(handshakeOk(base, 'K'), true)
  assert.equal(handshakeOk([base[0], 'upgrade: WebSocket', 'connection: keep-alive, upgrade', 'sec-websocket-accept: K'], 'K'), true, 'case and lists')
  for (const [why, lines] of [
    ['wrong key', base.with(3, 'Sec-WebSocket-Accept: X')], ['no Upgrade', base.toSpliced(1, 1)], ['no Connection', base.toSpliced(2, 1)],
    ['not 101', base.with(0, 'HTTP/1.1 200 OK')], ['an extension', [...base, 'Sec-WebSocket-Extensions: permessage-deflate']],
    ['a subprotocol', [...base, 'Sec-WebSocket-Protocol: x']], ['a broken line', [...base, 'nonsense']],
  ]) assert.equal(handshakeOk(lines, 'K'), false, why)
})

test('getJson: loopback only, and a proxy from the environment is never used', async () => {
  const { getJson } = await import('../skin-lib.mjs')
  await assert.rejects(getJson('http://192.168.1.5:6665/json/list'), /loopback/)
  await assert.rejects(getJson('https://127.0.0.1:6665/json/list'), /loopback http:/)
  const http = await import('node:http')
  const s = http.createServer((q, r) => r.end('[{"type":"node"}]'))
  await new Promise((res) => s.listen(0, '127.0.0.1', res))
  try {
    const lib = new URL('../skin-lib.mjs', import.meta.url).href
    const code = `import(${JSON.stringify(lib)}).then(m => m.getJson('http://127.0.0.1:${s.address().port}/json/list')).then(v => console.log(JSON.stringify(v)), e => console.log('ERR ' + e.message))`
    // Async on purpose: a blocking spawn would stop this process from answering its own server.
    const { execFile } = await import('node:child_process')
    const r = await new Promise((res) => execFile(process.execPath, ['-e', code], { encoding: 'utf8', timeout: 10_000, env: { ...process.env, NODE_USE_ENV_PROXY: '1', HTTP_PROXY: 'http://127.0.0.1:9', http_proxy: 'http://127.0.0.1:9', NO_PROXY: '', no_proxy: '' } }, (e, stdout, stderr) => res({ stdout, stderr })))
    assert.equal(r.stdout.trim(), '[{"type":"node"}]', r.stdout + r.stderr)
  } finally { s.closeAllConnections?.(); s.close() }
})

// 3 Dec 2026: a stranger on the other port must not stop the cleanup from finding Claude's debugger.
test('pickListener: one port, both ports with Claude on one, and the unclear cases', async () => {
  const { pickListener } = await import('../skin-lib.mjs')
  const r = (out, status = 0) => ({ status, out, err: '', failed: false })
  const claude = (pid) => pid === 9
  assert.equal(pickListener(r('', 1), claude), 'none')
  assert.deepEqual(pickListener(r('p9\nf1\nn127.0.0.1:6665\n'), claude), { pid: 9, names: ['127.0.0.1:6665'], port: 6665 })
  assert.deepEqual(pickListener(r('p7\nf1\nn127.0.0.1:9229\n'), claude), { pid: 7, names: ['127.0.0.1:9229'], port: 9229 }, 'one port: the owner checks decide later')
  assert.deepEqual(pickListener(r('p7\nf1\nn127.0.0.1:9229\np9\nf2\nn127.0.0.1:6665\n'), claude), { pid: 9, names: ['127.0.0.1:6665'], port: 6665 }, 'stranger on 9229')
  assert.deepEqual(pickListener(r('p9\nf2\nn127.0.0.1:9229\np7\nf1\nn127.0.0.1:6665\n'), claude), { pid: 9, names: ['127.0.0.1:9229'], port: 9229 }, 'stranger on 6665')
  assert.throws(() => pickListener(r('p7\nn127.0.0.1:9229\np8\nn127.0.0.1:6665\n'), claude), /neither/)
  assert.throws(() => pickListener(r('p9\nn127.0.0.1:9229\nn127.0.0.1:6665\n'), claude), /both/, 'Claude on both is not clear')
  assert.throws(() => pickListener(r('p7\nn127.0.0.1:6665\np8\nn127.0.0.1:6665\n'), claude), /2 owners/)
  assert.throws(() => pickListener(r('p9\nn127.0.0.1:1234\n'), claude), /not a debugger port/)
  assert.throws(() => pickListener({ failed: true }, claude), /lsof/)
  assert.throws(() => pickListener(r('x', 1), claude), /lsof failed/)
})

test('skin.mjs locks the chosen port: later looks, the owner check and the close check use that port only', async () => {
  const { readFileSync } = await import('node:fs')
  const src = readFileSync(new URL('../skin.mjs', import.meta.url), 'utf8')
  assert.match(src, /if \(PORT_LOCKED\) return parseListener\(run\('\/usr\/sbin\/lsof', \['-nP', `-iTCP:\$\{PORT\}`/)
  assert.match(src, /runAsync\('\/usr\/sbin\/lsof', \['-nP', `-iTCP:\$\{PORT\}`, '-sTCP:LISTEN', '-Fpn'\]\)\.then\(r => parseListener\(r, PORT\)\)/)
  assert.ok(!src.includes('portOfNames'), 'the old any-port pick is gone')
})

// 3 Dec 2026: only Claude listening counts as Claude's debugger being open (another program on 9229 does not).
test('claudePortState and claudePidState: open only for Claude, unclear is unknown', async () => {
  const { claudePortState, claudePidState, CLAUDE_BINARY } = await import('../skin-lib.mjs')
  const r = (stdout, status = 0, stderr = '') => ({ status, error: undefined, stdout, stderr })
  const who = (map) => (pid) => (pid in map ? map[pid] : null)
  assert.equal(claudePortState(r('', 1), who({})).state, 'closed')
  assert.equal(claudePortState(r('p9\nf1\n'), who({ 9: true })).state, 'open')
  assert.equal(claudePortState(r('p7\nf1\n'), who({ 7: false })).state, 'closed', 'only another program')
  assert.match(claudePortState(r('p7\nf1\n'), who({ 7: false })).detail, /not Claude/)
  assert.equal(claudePortState(r('p7\np9\n'), who({ 7: false, 9: true })).state, 'open', 'Claude beside a stranger')
  assert.equal(claudePortState(r('p7\n'), who({})).state, 'unknown', 'could not tell')
  assert.equal(claudePortState(r('open'), who({})).state, 'unknown', 'not -Fp output')
  assert.equal(claudePortState(r('', 1, 'denied'), who({})).state, 'unknown')
  assert.equal(claudePortState({ status: null, error: new Error('x'), stdout: '', stderr: '' }, who({})).state, 'unknown')
  assert.equal(claudePidState(r(`${CLAUDE_BINARY}\n`)), true)
  assert.equal(claudePidState(r('/usr/local/bin/node\n')), false)
  assert.equal(claudePidState(r('', 1)), null, 'gone: the port may have a new owner, so unclear')
  assert.equal(claudePidState(r('', 2, 'x')), null)
})

test('guardian: a stranger on a debugger port stops it without a close; Claude or unclear keeps it closing', async () => {
  const { mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const path = (await import('node:path')).default
  const { guardScript, CLAUDE_BINARY } = await import('../skin-lib.mjs')
  const run = (lsofBody, psComm) => {
    const d = mkdtempSync(path.join(tmpdir(), 'skin-guard-'))
    try {
      const lsof = path.join(d, 'lsof'); writeFileSync(lsof, `#!/bin/sh\n${lsofBody}\n`, { mode: 0o755 })
      const ps = path.join(d, 'ps'); writeFileSync(ps, `#!/bin/sh\necho "${psComm}"\n`, { mode: 0o755 })
      const close = path.join(d, 'close'); writeFileSync(close, `#!/bin/sh\necho c >> "${d}/closes"\n`, { mode: 0o755 })
      spawnSync('/bin/sh', ['-c', guardScript({ lsof, ps, first: 0, gap: 0, tries: 2, limit: 3 }), close, 'x'], { encoding: 'utf8', timeout: 20_000 })
      return existsSync(path.join(d, 'closes')) ? readFileSync(path.join(d, 'closes'), 'utf8').trim().split('\n').length : 0
    } finally { rmSync(d, { recursive: true, force: true }) }
  }
  assert.equal(run('printf "p4242\\nf20\\n"; exit 0', '/usr/local/bin/node'), 0, 'only a stranger: nothing to close')
  assert.equal(run('printf "p4242\\nf20\\n"; exit 0', CLAUDE_BINARY), 2, 'Claude: keeps closing')
  assert.equal(run('echo open; exit 0', '/usr/local/bin/node'), 2, 'output it cannot read: keeps closing')
  assert.equal(run('exit 1', CLAUDE_BINARY), 0, 'nothing listens: done')
})

test('skin-auto and skin.mjs use the Claude-aware checks', async () => {
  const { readFileSync } = await import('node:fs')
  const auto = readFileSync(new URL('../skin-auto.mjs', import.meta.url), 'utf8')
  const skin = readFileSync(new URL('../skin.mjs', import.meta.url), 'utf8')
  assert.match(auto, /const portNow = \(\) => claudePortState\(/)
  assert.match(auto, /return claudePortState\(look\(\), isClaudePid, look\)/)
  assert.match(auto, /const portNow = \(\) => claudePortState\(lsofListen\(\), isClaudePid, lsofListen\)/)
  assert.match(auto, /\(await probeDebugPorts\(\)\)\.state === 'open' && \(await portNowAsync\(\)\)\.state === 'open'/)
  assert.match(skin, /probeDebugPorts\(\{ host: HOST, ports: \[port\] \}\)/)
  assert.match(skin, /some\(isClaudePid\)\)\) throw new Error\('The debugger port is already open/)
})

test('handshake details: a malformed status line, and a complete header over 16 KB, are refused', async () => {
  const { handshakeOk, InspectorSocket } = await import('../skin-lib.mjs')
  const { createHash } = await import('node:crypto')
  const rest = ['Upgrade: websocket', 'Connection: Upgrade', 'Sec-WebSocket-Accept: K']
  assert.equal(handshakeOk(['HTTP/1.1 101-x', ...rest], 'K'), false)
  assert.equal(handshakeOk(['HTTP/1.1 1010 x', ...rest], 'K'), false)
  assert.equal(handshakeOk(['HTTP/1.1 101', ...rest], 'K'), true, 'no reason text is fine')
  const s = createServer((c) => c.once('data', (d0) => { const key = /Sec-WebSocket-Key: (.+)\r\n/.exec(String(d0))?.[1] ?? ''; const acc = createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64'); c.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${acc}\r\nX-Pad: ${'a'.repeat(17_000)}\r\n\r\n`) }))
  await new Promise((res) => s.listen(0, '127.0.0.1', res))
  try {
    const ws = new InspectorSocket(`ws://127.0.0.1:${s.address().port}/x`)
    let opened = false
    const erred = await new Promise((res) => { ws.onopen = () => { opened = true }; ws.onerror = () => res(true); setTimeout(() => res(false), 2000) })
    assert.equal(opened, false)
    assert.equal(erred, true)
  } finally { s.close() }
})

test('round 3: a failed or partial lookup never proves "not Claude", and the tick only locks Claude\'s own listener', async () => {
  const { claudePortState, claudePidState, CLAUDE_BINARY } = await import('../skin-lib.mjs')
  const r = (stdout, status = 0, stderr = '') => ({ status, error: undefined, stdout, stderr })
  assert.equal(claudePidState(r('', 0)), null, 'blank answer')
  assert.equal(claudePidState(r('', 1, 'ps: error')), null, 'exit 1 with an error')
  assert.equal(claudePidState(r(`${CLAUDE_BINARY}\n`, 0, 'warning')), null, 'a warning makes it partial')
  assert.equal(claudePortState(r('p7\nf1\n', 0, 'lsof: WARNING: can\'t stat()'), () => false).state, 'unknown', 'partial lsof listing')
  const { readFileSync } = await import('node:fs')
  const skin = readFileSync(new URL('../skin.mjs', import.meta.url), 'utf8')
  assert.match(skin, /if \(l === 'none' \|\| l\.pid !== claudePid\) return null/)
  // Every connection is checked before anything is written to it.
  assert.match(skin, /verifiedSocket\(\{ host: HOST, port: PORT, check: \(sock\) => checkSocket\(pid, sock\) \}\)/)
  assert.match(skin, /getJson\(`http:\/\/\$\{HOST\}:\$\{PORT\}\/json\/list`, \{ signal: abort\.signal, connect: \(\) => s1 \}\)/)
  assert.match(skin, /new InspectorSocket\(url, \{ connect: \(\) => s2 \}\)/)
})

test('guardian: a failing ps counts as Claude may be listening (keeps closing)', async () => {
  const { mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const path = (await import('node:path')).default
  const { guardScript } = await import('../skin-lib.mjs')
  const d = mkdtempSync(path.join(tmpdir(), 'skin-guard-'))
  try {
    const lsof = path.join(d, 'lsof'); writeFileSync(lsof, '#!/bin/sh\nprintf "p4242\\nf20\\n"; exit 0\n', { mode: 0o755 })
    const ps = path.join(d, 'ps'); writeFileSync(ps, '#!/bin/sh\necho "ps: broken" >&2; exit 2\n', { mode: 0o755 })
    const close = path.join(d, 'close'); writeFileSync(close, `#!/bin/sh\necho c >> "${d}/closes"\n`, { mode: 0o755 })
    spawnSync('/bin/sh', ['-c', guardScript({ lsof, ps, first: 0, gap: 0, tries: 2, limit: 3 }), close, 'x'], { encoding: 'utf8', timeout: 20_000 })
    assert.equal(existsSync(path.join(d, 'closes')) ? readFileSync(path.join(d, 'closes'), 'utf8').trim().split('\n').length : 0, 2)
  } finally { rmSync(d, { recursive: true, force: true }) }
})

test('round 4: each connection is checked before a byte is written; a failed check sends nothing', async () => {
  const { verifiedSocket, getJson, InspectorSocket } = await import('../skin-lib.mjs')
  const { createHash } = await import('node:crypto')
  const got = []
  const open = new Set()
  const s = createServer((c) => {
    open.add(c); c.on('close', () => open.delete(c))
    c.on('data', (d) => {
      const t = String(d); got.push(t)
      if (t.startsWith('GET /json/list')) c.end('HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nConnection: close\r\n\r\n[{"type":"node"}]')
      else if (t.startsWith('GET /ws')) { const key = /Sec-WebSocket-Key: (.+)\r\n/.exec(t)?.[1] ?? ''; c.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')}\r\n\r\n`) }
    })
  })
  await new Promise((res) => s.listen(0, '127.0.0.1', res))
  const port = s.address().port
  try {
    // A failed check: rejected, the socket destroyed, nothing written.
    await assert.rejects(verifiedSocket({ host: '127.0.0.1', port, check: async () => { throw new Error('not Claude') } }), /not Claude/)
    await new Promise((r) => setTimeout(r, 100))
    assert.equal(got.length, 0, 'nothing reached the listener')
    // A passed check: the listing and the handshake go over the checked sockets.
    let checks = 0
    const ok = () => verifiedSocket({ host: '127.0.0.1', port, check: async () => { checks++; assert.equal(got.length, checks === 1 ? 0 : 1, 'checked before writing') } })
    const s1 = await ok()
    assert.deepEqual(await getJson(`http://127.0.0.1:${port}/json/list`, { connect: () => s1 }), [{ type: 'node' }])
    const s2 = await ok()
    const ws = new InspectorSocket(`ws://127.0.0.1:${port}/ws`, { connect: () => s2 })
    const opened = await new Promise((res) => { ws.onopen = () => res(true); ws.onerror = () => res(false); setTimeout(() => res(false), 2000) })
    assert.equal(opened, true)
    ws.close()
    assert.equal(checks, 2)
  } finally { for (const c of open) c.destroy(); s.close() }
})

test('round 4: the guardian keeps closing when ps fails with only an error message', async () => {
  const { mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const path = (await import('node:path')).default
  const d = mkdtempSync(path.join(tmpdir(), 'skin-guard-'))
  try {
    const lsof = path.join(d, 'lsof'); writeFileSync(lsof, '#!/bin/sh\nprintf "p4242\\nf20\\n"; exit 0\n', { mode: 0o755 })
    const ps = path.join(d, 'ps'); writeFileSync(ps, '#!/bin/sh\necho "ps: something went wrong" >&2; exit 1\n', { mode: 0o755 })
    const close = path.join(d, 'close'); writeFileSync(close, `#!/bin/sh\necho c >> "${d}/closes"\n`, { mode: 0o755 })
    spawnSync('/bin/sh', ['-c', guardScript({ lsof, ps, first: 0, gap: 0, tries: 2, limit: 3 }), close, 'x'], { encoding: 'utf8', timeout: 20_000 })
    const n = existsSync(path.join(d, 'closes')) ? readFileSync(path.join(d, 'closes'), 'utf8').trim().split('\n').length : 0
    assert.equal(n, 2, 'an error from ps is not proof the pid is gone')
  } finally { rmSync(d, { recursive: true, force: true }) }
})

test('round 5: the listing request really goes over the checked socket; lookups that move or warn prove nothing', async () => {
  const { getJson, socketOwner, claudePortState, claudePidState, CLAUDE_BINARY } = await import('../skin-lib.mjs')
  const { connect: netConnect } = await import('node:net')
  const seen = []
  const open = new Set()
  const s = createServer((c) => { open.add(c); c.on('close', () => open.delete(c)); c.on('data', (d) => { seen.push(c.remotePort); c.end('HTTP/1.1 200 OK\r\nConnection: close\r\nContent-Length: 2\r\n\r\n[]') }) })
  await new Promise((res) => s.listen(0, '127.0.0.1', res))
  const port = s.address().port
  try {
    const pre = netConnect({ host: '127.0.0.1', port })
    await new Promise((r) => pre.once('connect', r))
    const prePort = pre.localPort // read while open: Node 22 forgets it once the socket closes
    let calls = 0
    assert.deepEqual(await getJson(`http://127.0.0.1:${port}/json/list`, { connect: () => { calls++; return pre } }), [])
    assert.equal(calls, 1, 'the only connection is the supplied one')
    assert.deepEqual(seen, [prePort], 'the request arrived on the checked socket')
  } finally { for (const c of open) c.destroy(); s.close() }
  const row = (n) => ({ failed: false, status: 0, out: `p1\nf5\nn${n}\n`, err: '' })
  assert.equal(socketOwner(row('127.0.0.1:5000->127.0.0.1:6665'), row('127.0.0.1:6665->127.0.0.1:5000'), 6665, 5000).ok, true)
  assert.equal(socketOwner(row('127.0.0.1:5000->127.0.0.1:6665'), row('127.0.0.1:6665->127.0.0.1:5000'), 6665, 5001).ok, false, 'the checked connection must be listed')
  assert.equal(socketOwner({ ...row('127.0.0.1:5000->127.0.0.1:6665'), err: 'lsof: WARNING' }, row('127.0.0.1:6665->127.0.0.1:5000'), 6665, 5000).ok, false, 'a warning means partial')
  const r = (stdout, status = 0, stderr = '') => ({ status, error: undefined, stdout, stderr })
  assert.equal(claudePortState(r('p7\nf1\n'), (p) => claudePidState(r('', 1))).state, 'unknown', 'a listed pid that vanished: look again')
  assert.equal(claudePortState(r('p7\nf1\n'), () => claudePidState(r('/usr/local/bin/node\n'))).state, 'closed', 'a stranger, cleanly shown')
  assert.equal(claudePortState(r('p7\nf1\n'), () => claudePidState(r(`${CLAUDE_BINARY}\n`))).state, 'open')
})

test('round 5: the guardian keeps closing when a listed pid has vanished (Claude may have taken the port)', async () => {
  const { mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const path = (await import('node:path')).default
  const d = mkdtempSync(path.join(tmpdir(), 'skin-guard-'))
  try {
    const lsof = path.join(d, 'lsof'); writeFileSync(lsof, '#!/bin/sh\nprintf "p4242\\nf20\\n"; exit 0\n', { mode: 0o755 })
    const ps = path.join(d, 'ps'); writeFileSync(ps, '#!/bin/sh\nexit 1\n', { mode: 0o755 })
    const close = path.join(d, 'close'); writeFileSync(close, `#!/bin/sh\necho c >> "${d}/closes"\n`, { mode: 0o755 })
    spawnSync('/bin/sh', ['-c', guardScript({ lsof, ps, first: 0, gap: 0, tries: 2, limit: 3 }), close, 'x'], { encoding: 'utf8', timeout: 20_000 })
    const n = existsSync(path.join(d, 'closes')) ? readFileSync(path.join(d, 'closes'), 'utf8').trim().split('\n').length : 0
    assert.equal(n, 2)
  } finally { rmSync(d, { recursive: true, force: true }) }
})

test('round 6: "only strangers" is closed only if a fresh listing is unchanged; ports are looked at together', async () => {
  const { claudePortState, guardScript } = await import('../skin-lib.mjs')
  const r = (stdout, status = 0, stderr = '') => ({ status, error: undefined, stdout, stderr })
  assert.equal(claudePortState(r('p7\nf1\n'), () => false, () => r('p7\nf1\n')).state, 'closed')
  assert.equal(claudePortState(r('p7\nf1\n'), () => false, () => r('p7\nf1\np9\nf2\n')).state, 'unknown', 'Claude took the port meanwhile')
  assert.equal(claudePortState(r('p7\nf1\n'), () => false, () => r('', 1)).state, 'unknown', 'the stranger let go: look again')
  const { mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const path = (await import('node:path')).default
  const d = mkdtempSync(path.join(tmpdir(), 'skin-guard-'))
  try {
    // The first listing shows only a stranger; every later one shows a new listener (Claude took the port).
    const lsof = path.join(d, 'lsof'); writeFileSync(lsof, `#!/bin/sh\nif [ -f "${d}/seen" ]; then printf "p9\\nf2\\n"; else touch "${d}/seen"; printf "p4242\\nf20\\n"; fi; exit 0\n`, { mode: 0o755 })
    const ps = path.join(d, 'ps'); writeFileSync(ps, '#!/bin/sh\necho /usr/local/bin/node\n', { mode: 0o755 })
    const close = path.join(d, 'close'); writeFileSync(close, `#!/bin/sh\necho c >> "${d}/closes"\n`, { mode: 0o755 })
    spawnSync('/bin/sh', ['-c', guardScript({ lsof, ps, first: 0, gap: 0, tries: 1, limit: 3 }), close, 'x'], { encoding: 'utf8', timeout: 20_000 })
    assert.ok(existsSync(path.join(d, 'closes')), 'a changed listing keeps the guardian closing')
  } finally { rmSync(d, { recursive: true, force: true }) }
})
