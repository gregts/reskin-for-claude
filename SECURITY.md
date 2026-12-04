# Security

The light flavour (`reskin-light`) opens no debugger and needs no click: it only sets colours through Claude's
official mod colours and keeps the skin name in Claude's mod store. Everything below is about the full flavour.

## The risk, in plain words

To reach Claude's whole window, the full flavour needs one click on Claude's own menu item **Developer > Enable Main Process
Debugger**. That click opens a debugger port on your Mac: `127.0.0.1:6665` on newer Claude (the menu item shows
`localhost:6665`), `127.0.0.1:9229` on older Claude. The debugger has no password.

While the port is open, any program on this Mac, under any user account, can run code inside Claude. Other machines
cannot reach it, and nothing from the internet can.

Reskin keeps that window as short as it can and checks that it is closed again. It is a hobby tool. If you are not
comfortable with this, do not use it.

## How long the port stays open

- **Normal run (`/skin <name>` or `tick`).** Reskin has everything prepared and is watching for the port before it asks
  you to click. As soon as the port opens it connects, paints, closes the port and reports the measured time ("seen
  open -> confirmed closed"). On the tested Mac with Chrome this was 0.1 s. On a Mac without Chrome it was 1.8 s,
  because the port stays open until you click OK on Claude's message (see below).
- **Click only while the card asks.** You have 60 seconds. After that, do not click. If you clicked late anyway, quit
  and reopen Claude. A backup guardian, started just before the card, looks about 90 seconds after it started and closes
  the port if it finds it open, but it stops at the first look that finds the port closed, so do not rely on it.
- **If Reskin dies after it saw the port open,** a second backup guardian, started at that moment, looks after about 43
  seconds (after 6 seconds if Reskin is already gone), then tries to close the port up to 30 times, 10 seconds apart,
  until it sees it closed. Each try can itself take a few seconds, so this can last several minutes. If Reskin dies in the instant between your click and seeing the
  port open, only the first guardian is left: quit and reopen Claude.
- **Once Reskin has set its timer inside Claude,** that timer closes the port after 8 s (painting a skin, or starting
  the helper with no skin) or 22 s (anything else), even if Reskin dies. Reskin sets it right after checking that the port belongs to Claude; before
  that, only the guardians close the port.
- **On a Mac without Google Chrome,** Claude shows "Inspector session is active" and freezes until you click OK. Nothing
  can close the port before that click, so the open time includes your click.
- **`skin.mjs` run directly** (developers only) has no guardian and no run lock. This release refuses `probe`,
  `type-probe`, `menu-probe`, `state`, `selftest`, `reset` and `batch`; offline checks remain available. Once it reaches Claude it
  sets the close timer (8 s with `--quick`, otherwise 22 s); if it stops before that, the port stays open until you quit
  Claude.
- **One more look near the end of a run.** Near the end of a click run, if enough of the run's time is left, Reskin
  waits 5 seconds and checks the closed port once more, before any backup guardian stands down. If it finds the port
  open again (most likely a second click on the menu item), it warns you, tries to close it and checks the result. An
  open or unreadable result stops the run with exit code 3 ("port not confirmed closed") and the guardians stay on
  duty. "Still closed 5 s later" in the report means the second look found the port closed; without those words, the
  look may have been skipped or unreadable, or found the port open again (then the warnings and the final port state
  say what happened). This is one extra
  look, not a watch after the run ends: click the item only while a Reskin card or run asks you to.
- **Switching skins later** (`/skin <name>` while the helper runs, `switch`, Raycast, the band) opens no port at all.

## What Reskin does to limit the risk

- Before asking for the click, checks Claude's code signature on disk and on the running process. If either check
  fails, it refuses. Later helper commands check the recorded Claude process, its start time and the helper's version;
  they do not repeat the signature check.
- Refuses a click run if the debugger port is already open. Two `skin-auto.mjs` runs never overlap (a lock on local port 47619),
  a lock `skin.mjs` run directly does not take (see above); helper commands started by `/skin` wait up to 20 seconds
  for it before refusing.
- Before sending anything, checks that the process listening on the port is that same signed Claude, listening on
  127.0.0.1 only, and that Claude itself holds the other end of Reskin's connection.
- Colour skins change colours only. A skin may set colour values and nothing else (no hiding, moving or relabelling), each stylesheet
  is at most 16 KB, and only Reskin's own 17 skins are accepted.
- The optional type sheet (project headers) has its own stricter check: exact selectors written into the code, only
  font size (11 to 16 px), font weight (400, 500, 600 or 700), the sidebar row text size, a colour that can only be
  one of the skin's own two text colour tokens, and on the open chat's project header row one fixed accent stripe
  (`box-shadow: inset 3px 0 0 0 var(--cds-text-accent)`, that exact value only). No other property, value, selector,
  link or font file is accepted. The header sheet itself is about 1.3 KB; the checker refuses any type slot (header
  sheet plus font parts) over 4,608 bytes. It is off until you run `/skin type on`.
- Fonts (optional) are small fixed rule sets, each checked text for text: exact selectors written into the code, one of
  eleven font names from a fixed table (no quotes, no font file, no link), sizes and weights from fixed tables. The helper
  only joins these checked parts in a fixed order; the whole slot is at most 4,608 bytes (4.5 KB). Off until you choose a font.
- Clears the menu tick when it closes the debugger and checks that it worked; if not, it tells you not to click the
  item and to quit and reopen Claude.
- Never clicks the menu item itself in this release, never runs at login and never reapplies a skin on its own.
- The appearance band (optional, `/skin band on`) only sends the same requests as the typed commands, through the
  colour helper. It never opens the port; with no helper, its setup button shows the same card and waits for your click.
- After the first skin, a colour helper stays inside Claude until it quits. It accepts only skin names, `off`, `remove`,
  a read-only check, `type-on` (only when this copy has the type sheet), `type-off` (always, as it only removes), and a
font request naming only parts this copy gave it (`font-off` always). Its files sit in `~/Library/Application Support/claude-skin/`, a folder only you can open
  (folder 700, files 600).
- Sends nothing off this Mac (its only connections are to Claude on 127.0.0.1) and changes no Claude files or settings.
- Normally writes one log entry per command to `~/Library/Logs/Reskin/skin.log`, with known secret formats removed.
  `/skin about`, `/skin log` and `/skin band on|off` write none; band button actions are logged; a change that finishes
  after `/skin` stopped waiting adds a separate completion entry. `RESKIN_LOG=off` turns the tool's own logging off for
  a direct run.

## Accepted risks

These were reviewed and left as they are:

- Any program running as you can ask the colour helper to switch skins, or fake its answers. Such a program could do
  more harm without Reskin. `/skin` talks to the helper through files in your user folder, so such a program could
  change them; quitting Claude always ends the helper.
- Settings in the environment (`RESKIN_STATE_DIR`, `RESKIN_LOG_DIR`, `SKIN_LOCK_PORT`) can move Reskin's files and
  lock. The `/skin` plugin passes none.
- On a Mac without Chrome there is no deadline: only your OK or quitting Claude ends the frozen state.
- The Developer menu item is found by its English name.
- The command you typed is written to the log. The secret filter knows common formats only.
- Node is found in `/opt/homebrew/bin`, then `/usr/local/bin`, then on your `PATH` (the Raycast scripts try your `PATH`
  first).
- A clock set back by more than 2 s, or a program backdating files, can make an old helper look like a leftover. The
  harm is a second skin on top; quitting Claude fixes it.

## Report a security problem

Use GitHub's private vulnerability reporting on this repository (the **Security** tab, then **Report a vulnerability**).
Please do not post details in a public issue. Include the Claude version, the macOS version, what you ran, and the
relevant log entry (read it first and remove anything private).

If a run leaves the debugger port open: quit and reopen Claude. `lsof -nP -iTCP:6665,9229 -sTCP:LISTEN` should then print
nothing.
