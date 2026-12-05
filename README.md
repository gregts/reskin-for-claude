# Reskin for Claude

**Total Reskin for the Claude desktop app on macOS: colours, fonts and the sidebar.**

- **17 colour skins** for the whole app (sidebar, chat, cards, menus and buttons), each with a dark and a light half
  that follows Claude's own Appearance setting.
- **Eleven fonts** you choose per part of the app, with sizes and weights.
- **Bigger project headers** in the Code tab's sidebar, coloured by activity.
- **An optional band** above the message box to switch all of it without typing.

**Easier on the eyes:** soft light skins, a pure black oled dark skin, and chat text sizes in the full flavour (Claude
removed its own Transcript text size setting in November). It never edits `Claude.app` and needs no admin password;
quitting Claude takes the full flavour's colours, fonts and headers off.

Choose colours, fonts or larger project headers, each on its own. With the full flavour nothing changes until you
apply it, and the band is optional; the light flavour starts on Dracula until you pick another skin.

[Which flavour?](#which-flavour) · [Install](#install) · [Update](#update) · [Use](#use) ·
[Remove](#remove-it-completely) · [Security](SECURITY.md)

https://github.com/user-attachments/assets/05a4a8aa-1eb6-4683-84c7-f9822a66cf17

## Which flavour?

Reskin comes in two flavours. Both have all 17 skins, each with a light and a dark half, and both use `/skin`.

- **Full:** the skins on the whole app, the Chat tab included, plus eleven fonts and bigger, bolder sidebar headers.
  It goes through Claude's Developer menu: one click each time Claude starts.
- **Light:** the skins on the Code tab, and they stay on after Claude restarts or updates itself. It never goes
  through the Developer menu, so it suits anyone uneasy about that. What it cannot do: the Chat tab, fonts and the
  bigger sidebar headers.

**Pick one.** The two flavours do not work together. If both are turned on, the full flavour is in charge: the light
flavour switches itself off and every `/skin` answer says so. To change flavour, turn the other one off in Terminal
(`claude plugin disable reskin-light@reskin-for-claude`, or `claude plugin disable skin@reskin-for-claude`), then quit
Claude completely (Cmd+Q) and open it again.

| | Light | Full |
|---|---|---|
| 17 skins, light and dark | Yes, in the Code tab | Yes, on the whole app |
| Your own skins (type three colour codes, save under a name) | Yes, `/skin custom` | No |
| Chat tab | No (Claude's mod colours cannot reach it) | Yes |
| Fonts, text sizes, bigger sidebar headers | No | Yes |
| After Claude restarts or updates itself | Still on | Off until you click again |
| Developer menu | Never | One click each time Claude starts |
| Exact colours | A few dark shades adjusted to pass Claude's contrast rule; the sidebar is Claude's own paler shade | Exact |
| How it works | Claude's official mod colours (Settings > Appearance shows **Remove colors**) | Claude's debugger, open for about a second |

Same skin names in both, short names included (`/skin dra`).

![Claude desktop in the Code tab with the dracula skin in light mode and bold purple project headers](screenshots/hero.png)

**Unofficial, just for fun, use at your own risk.** Reskin is not made, checked or endorsed by Anthropic. "Claude" is a
trademark of Anthropic, PBC. The full flavour changes colours and, only if you turn them on, fonts and the sidebar's
project headers, through Claude's own Developer menu; the light flavour uses Claude's official mod colours. Either
may stop working after a Claude update. Read [SECURITY.md](SECURITY.md) before the full flavour's first run: the one
step it needs opens a debugger on your Mac for a moment. Full notice: [NOTICE.md](NOTICE.md).

Reskin sends nothing off this Mac and does not touch your chats. Light flavour: `/skin off` turns its colours off in every
Code tab session and they stay off (**Remove colors** in Claude's Settings > Appearance clears them only until the next
session starts). Full flavour: undo colours with `/skin off`, project headers with
`/skin type off` and fonts with `/skin font off`; `/skin remove` takes off all three and stops the helper. Quitting
Claude also takes off the colours, fonts and project headers and stops the helper. The band is separate: if it is on,
it comes back in new sessions until you type `/skin band off`. To uninstall, see
[Remove it completely](#remove-it-completely).

AI agents: read [`skin/skin-tool/AGENTS.md`](skin/skin-tool/AGENTS.md) before you run anything, and ask the user before
every `tick`.

## How it started

Reskin began as colour skins, sparked by a theme that gives OpenAI's Codex a Claude-style look (see Credits below).
What turned it into this was the project headers in the Code tab's sidebar: they were so small that I struggled to
read them. Making them bigger led to fonts, fonts led to sizes and weights, and typing a command for every change got
old, so the band came last. I am not a developer: Reskin is built with AI coding tools, mostly Claude Code, and each
release is tried by hand on a real Mac before it ships. 2.0 is where that ended up: the whole look, not just colours.

![Claude with no skin on the left; with Dracula, Inter Tight and bigger project headers on the right](screenshots/before-after.png)

*Left: Claude's own colours and fonts. Right: Dracula with Inter Tight and the bigger project headers.*

## The skins

Each picture: the dark half on the left, the light half on the right. Real screenshots of the Claude desktop app
with each skin on. Each also shows one of the eleven fonts, named beside the skin: fonts are chosen separately and do
not come with a skin. All of them were taken in the Code tab of the Claude desktop app, with the sidebar sections open.

| | |
|---|---|
| **absolutely**, shown with Inter Tight<br>![absolutely, dark and light, shown with Inter Tight](screenshots/absolutely.png) | **ayu**, shown with Commissioner<br>![ayu, dark and light, shown with Commissioner](screenshots/ayu.png) |
| **catppuccin**, shown with Zen Maru Gothic<br>![catppuccin, dark and light, shown with Zen Maru Gothic](screenshots/catppuccin.png) | **classic**, shown with Literata<br>![classic, dark and light, shown with Literata](screenshots/classic.png) |
| **dracula**, shown with Inter Tight<br>![dracula, dark and light, shown with Inter Tight](screenshots/dracula.png) | **github**, shown with Roboto<br>![github, dark and light, shown with Roboto](screenshots/github.png) |
| **gruvbox**, shown with Lato<br>![gruvbox, dark and light, shown with Lato](screenshots/gruvbox.png) | **kanagawa**, shown with JetBrains Mono<br>![kanagawa, dark and light, shown with JetBrains Mono](screenshots/kanagawa.png) |
| **linea**, shown with IBM Plex Sans<br>![linea, dark and light, shown with IBM Plex Sans](screenshots/linea.png) | **night-owl**, shown with JetBrains Mono<br>![night-owl, dark and light, shown with JetBrains Mono](screenshots/night-owl.png) |
| **nord**, shown with IBM Plex Sans<br>![nord, dark and light, shown with IBM Plex Sans](screenshots/nord.png) | **oled**, shown with Geist<br>![oled, dark and light, shown with Geist](screenshots/oled.png) |
| **one**, shown with Lato<br>![one, dark and light, shown with Lato](screenshots/one.png) | **rose-pine**, shown with Literata<br>![rose-pine, dark and light, shown with Literata](screenshots/rose-pine.png) |
| **solarized**, shown with Noto Sans<br>![solarized, dark and light, shown with Noto Sans](screenshots/solarized.png) | **tokyo-night**, shown with Commissioner<br>![tokyo-night, dark and light, shown with Commissioner](screenshots/tokyo-night.png) |
| **vs**, shown with Roboto<br>![vs, dark and light, shown with Roboto](screenshots/vs.png) | |

The pictures show the full flavour with a font. The light flavour gives nearly the same colours in the Code tab: nine
dark halves differ so Claude agrees to paint them, most slightly and One's warning colour clearly, and the sidebar is
Claude's own paler shade.

Every skin also has a short name, its first three letters: `/skin dra`, `/skin nor`, `/skin kan`, `/skin tok`
(`/skin owl` for night-owl). Old and common names work too (`tokyo-night-day`, `rose-pine-dawn`, `catppuccin-latte`).

**Too bright?** Try one, solarized or nord. **Miss the cream?** Try classic, rose-pine (Dawn) or solarized light.
**OLED screen?** Try oled: in the full flavour, a true black page and sidebar with calm, warm text (its light half is
classic's; the light flavour keeps Claude's slightly paler sidebar).

Reskin brings Dracula, Nord, Catppuccin, Gruvbox, Tokyo Night, Rosé Pine, Solarized, Kanagawa, GitHub, One Dark and
One Light, Ayu, Night Owl and VS Code-style themes to the Claude desktop app, each in light and dark, plus its own
true black OLED skin.

**The white family.** Seven light halves are near-white, because their source themes really are: github, vs, linea,
one, night-owl, ayu and absolutely. Switching between two of them changes the window only a little. The band's Skins
row confirms your choice with "✓ Now on: &lt;skin&gt;" and six colour squares. For a light look that is clearly different,
try catppuccin, gruvbox, kanagawa, rose-pine, solarized or tokyo-night.

In the full flavour the session status dots in the sidebar use the same colours in every skin, one set for dark and one
for light, so a dot always means the same thing (in the light flavour they follow each skin's own colours): blue unread, orange waiting for you, red error, grey running. Where each colour comes from:
[`ATTRIBUTION.md`](skin/skin-tool/ATTRIBUTION.md).

## Install

### Light flavour

Needs the Claude desktop app with Claude Code 2.1.324 or later in its Code tab (type `/status` in a Code tab session
to see the version). Tested on macOS. Run these two lines in Terminal:

```
claude plugin marketplace add gregts/reskin-for-claude
claude plugin install reskin-light@reskin-for-claude
```

Then open a new Code tab session (or type `/reload-plugins`). Dracula is on until you pick another skin:
`/skin nord`, `/skin kan`, `/skin list`, `/skin off`. One switch changes every Code tab session within about 2
seconds. Nothing else is needed: no Developer Mode, no click.

Your own skins: `/skin custom` opens a band above the message box (✕ closes it). Pick Light or Dark, type three colour
codes (background, text, accent) and watch them change as you type, then type a name in **Save as** and press Enter.
It is a skin now: `/skin my-blue` puts it back on. The band checks first whether Claude will paint it (Claude refuses
a theme with text that is too faint). More in the light flavour's
[README](reskin-light/README.md#your-own-colours).

### Full flavour

#### What you need

| Need | Why |
|---|---|
| A Mac with the Claude desktop app in `/Applications` | Reskin recolours that app only (not Windows, not Linux, not the claude.ai website), and checks Claude's signature at `/Applications/Claude.app`. |
| Claude Code, to get the `/skin` command | Reskin ships as a Claude Code plugin. It has been used from the desktop app's Code tab. |
| Node 22 or newer | The tool is a Node script and refuses older Node. |
| Developer Mode on in Claude (first time only) | The menu item Reskin needs only exists in Developer Mode. In Claude choose Help > Troubleshooting > Enable Developer Mode, then Enable in the message that follows. Claude restarts, and a Developer menu appears. |

No Accessibility permission, no network and no change to Claude's files.

Run these two lines in Terminal (they need Claude Code's `claude` command):

```
claude plugin marketplace add gregts/reskin-for-claude
claude plugin install skin@reskin-for-claude
```

Then type `/reload-plugins` in a Code tab session of the Claude desktop app, or restart Claude. Every `/skin` command
is typed there, in the Code tab (not in a normal chat).

If you also use hellosverre's [claude-skins](https://github.com/hellosverre/claude-skins) (it restyles Claude Code's
chat drawing, not the whole app), note that both plugins use the `/skin` command and only one can have it: whichever loads
second loses its `/skin` (if Reskin is the one that loses, it shows a status line saying so). Keep one of them enabled at a time.

## Update

**Had both flavours installed?** From 2.3.1 they do not run together. First turn off the one you are not keeping
(`claude plugin disable reskin-light@reskin-for-claude`, or `claude plugin disable skin@reskin-for-claude`), then update
the one you keep as below, then quit Claude completely (Cmd+Q) and open it again.

Light flavour: `claude plugin marketplace update reskin-for-claude`, then
`claude plugin update reskin-light@reskin-for-claude`, then `/reload-plugins`.

Full flavour: run these two lines in Terminal:

```
claude plugin marketplace update reskin-for-claude
claude plugin update skin@reskin-for-claude
```

Then type `/reload-plugins` in each open Code tab session, so it runs the new version. When the release notes say the
colour helper inside Claude changed (2.4.0 changes it), quit Claude completely (Cmd+Q) and open it again
instead: Reskin refuses an older helper until Claude restarts, and a command that meets one says "Quit and reopen
Claude once". Quitting and reopening is always safe.

After a restart, type `/skin <name>` in a Code tab session to apply a skin again. If you use fonts or project headers without a skin,
type `/skin fonts --tick` or `/skin type on --tick` instead. Wait for the card before you click **Developer > Enable
Main Process Debugger**. The project headers and fonts you had come back in that same run; the report says if one
could not.

## Use

This section and the ones under it are about the full flavour.

1. Type `/skin list` to see the skins.
2. Type `/skin nord` (or another skin name). Wait for the card, then click **Developer > Enable Main Process
   Debugger** once in Claude's top menu bar, within 60 seconds and only while the card is asking. Do not click before
   the card appears or after the run ends. If you clicked late, or the item was already ticked before you started,
   quit Claude completely (Cmd+Q) and reopen it before trying again.
3. After your click, Reskin paints the colours, closes the debugger again and reports what it checked. This is the
   only step that opens anything.
   - With Google Chrome installed, Claude opens a `chrome://inspect` tab in it. Close that tab.
   - Without Google Chrome, Claude shows a message "Inspector session is active" and freezes until you click OK. Click OK.
4. Later switches need no click: `/skin dracula`, `/skin off`. A small colour helper stays inside Claude until Claude
   quits. After Claude quits, its own colours return; starting the helper again needs one click, whether you start
   with a skin, fonts or project headers.

### The appearance band (optional, off until you turn it on)

`/skin band on` adds a quiet line above the message box: **Skins**, **Fonts**, **Sidebar**, **Favourites** and the numbers **1 2 3**. Press
a word to open its row underneath (one row at a time); press it again, or the ✕ at the right, to close it. A saved number
puts its favourite on instead (see below). `/skin band off`
hides the band. It stays on or off for every session until you change it; a new chat shows it once its session starts.

- **Skins**: pick a skin (or Claude's own colours) and press Apply. When Reskin has read back that the skin is on, the
  row says "✓ Now on: &lt;skin&gt;" with six small colour squares: the light page, sidebar and accent, then the dark ones.
  (A skin switched by typing clears that line.) Reset puts Claude's own colours back (the helper stays, so the next skin needs no click).
- **Fonts**: the same row as `/skin fonts`.
- **Sidebar**: the project headers on or off (`/skin type on` / `/skin type off`), with Apply.
- **Favourites 1, 2, 3**: each number holds one whole combination: the skin, the fonts with their sizes and weights,
  and the project headers. A number in colour holds a combination, and pressing it puts all of it on at
  once; a dim one is empty, and pressing it opens the Favourites row on that slot. In that row, **Save what's on now** keeps what
  you see (Reskin reads it back first, and says so if any part cannot be read), and **Clear** empties the slot. Typed:
  `/skin fav` lists them, `/skin fav 1` puts one on, `/skin fav save 1` and `/skin fav clear 1`.
- The band's buttons go through the colour helper only and never tick anything by themselves. With no helper yet, a
  row offers **Set up with one tick…**, which opens the usual card. Wait for that card, then click **Developer > Enable
  Main Process Debugger** once.

Other commands: `/skin status` shows the current setup, `/skin check` checks that the skin still shows its own
colours, `/skin log` shows the last five runs, and `/skin about` explains Reskin. `/skin remove` takes off the colours,
fonts and project headers and stops the helper. Project headers (`/skin type on`) and fonts (`/skin fonts`) are
described next.

### Project headers with activity colours (optional, off until you turn it on)

`/skin type on` sets the Code tab sidebar's project headers to 14px. Quiet projects use the main text colour. A
project with a session that is running, waiting for you or unread uses the skin's accent colour, a little heavier,
whether the project is folded or open. The project holding the chat you are in also uses the accent, with a thin
accent stripe at the left of its header. The shared sidebar row text size becomes 13px. These changes use the skin's
colours, or Claude's own colours when no skin is on, and work in light and dark mode.

- It needs the colour helper. With no helper yet, `/skin type on --tick` starts it with one click and puts no skin on
  (Claude keeps its own colours); or apply a skin first. After that, `type on` and `type off` need no click.
- `/skin off` leaves the project headers on; `/skin type off` takes them off; `/skin remove` takes off both.
- Folded projects keep their colours: Claude keeps a folded project's sessions in the page, just hidden.
- The session-name size is a shared sidebar size, so a few other small sidebar texts become 13px too.
- After Claude quits, `/skin status` reminds you; `/skin type on --tick` brings it back with no skin, or the next skin
  brings it back by itself.
- Turning project headers off may reload Claude's pages if Reskin cannot confirm that the change was removed. Your
  colour skin stays on.

### Fonts (optional, off until you choose one)

`/skin fonts` opens a row above the message box. Choose a part and a font, then press Apply. Chat text, Sidebar rows
and Project headers also offer a size and a weight (how light or bold the letters look); All parts and Everything else
offer a font only.

| Part | What it changes |
|---|---|
| All parts | One font throughout the app; each part keeps its own size and weight |
| Chat text | Claude's replies, the questions you have sent, and the message box |
| Sidebar rows | Session names and other sidebar row text |
| Project headers | Project names in the Code tab sidebar |
| Everything else | Menus, buttons and settings; also the font of any part without its own font choice |

**Reset depends on the part you picked:**

- For Chat text, Sidebar rows or Project headers, Reset removes that part's font, size and weight choices. Its font
  then follows Everything else, which is Claude's own font unless you chose one there.
- For Everything else, Reset puts Claude's own font back as the shared font and keeps the other parts' own choices.
- For All parts, Reset removes every font choice but keeps each part's size and weight.
- To clear every font, size and weight choice, type `/skin font off`.

None of these turns off the separate project headers feature (`/skin type on`): its 14px headers and 13px session
names stay until `/skin type off`.

You can also type `/skin font plex 16` (IBM Plex Sans throughout the app, chat text at 16px) or `/skin font list` (the
fonts, whether each is installed, and where to download it).

- Eleven free fonts (SIL Open Font License, as distributed by Google Fonts): Commissioner, Geist, Google Sans, IBM Plex Sans, Inter Tight,
  JetBrains Mono, Lato, Literata, Noto Sans, Roboto and Zen Maru Gothic. Reskin ships names only, never font files: install a font first (`/skin font
  list` has the links); Reskin checks that it is installed before it uses it.
- Sizes: chat text 12 to 16 px, sidebar rows 12 to 15 px, project headers 12 to 16 px. Weights: chat text and sidebar
  rows 300, 400 or 500; project headers 400, 500 or 600; only weights the chosen font has. All parts and Everything
  else choose a font only. Bold stays bold. Code keeps its own font; code and some icons may follow a weight.
- It needs the colour helper. With no helper yet, `/skin fonts --tick` (or `/skin font plex 14 --tick`, or
  `/skin font plex type on --tick`) starts it with one click and puts no skin on; or apply a skin first. After that,
  fonts need no click.
- While a Reskin font is on, Claude's own font menu has no effect on the text using it. On Claude versions that still
  have a Transcript text size setting, it has no effect on chat text while a Reskin chat size is on.
- `/skin check` says, per part, whether the font, size and weight on screen match. `/skin font off` or `/skin remove`
  takes the fonts off; `/skin off` keeps them.
- Closing the row hides its controls; the fonts, sizes and weights you applied stay on. Type `/skin fonts` to reopen
  it, or `/skin font off` to clear those choices.

### Fonts and headers with no skin (one click)

`/skin type on --tick`, `/skin font <name> [size] --tick`, `/skin font <name> type on --tick` and `/skin fonts --tick`
start the colour helper with one click on **Developer > Enable Main Process Debugger** and put no skin on. Before you
click, the card says what will happen: any Reskin skin is taken off, a Claude page may reload once, and the headers and
fonts you had last time come back too (listed by name, size and weight). After the click the helper takes any skin off,
checks that no skin is on, then sets each part in turn and stops at the first one that does not work (the answer says
what is on). If a colour helper is already running, these commands say no click is needed: use them without `--tick`.
`/skin type off --tick` and `/skin font off --tick` are refused (with no helper there is nothing to turn off), and
`/skin off --tick` still takes the skin and the helper away.

The desktop app does not show a typeahead list of skin names after `/skin`. Use `/skin list` instead.

After a Claude update, run `/skin check` once: it checks sampled colours and reports missing page structures.

### Without the plugin

From the `skin/skin-tool` folder of a copy of this repo:

```
node skin-auto.mjs --check
node skin-auto.mjs tick nord
node skin-auto.mjs switch dracula
node skin-auto.mjs status
node skin-auto.mjs check
```

`--check` is read-only and lists what this Mac still needs. With no helper running, `tick <name>` applies a skin and
starts the helper: click **Developer > Enable Main Process Debugger** within 60 seconds. `tick off [--want-font=<name>] [--want-type=on]`
starts the colour helper with no skin (the same click). After that, `switch` takes a skin name, `off` or
`remove`, with no click.

### Raycast

`skin/skin-tool/raycast/` holds two Raycast script commands. They only switch skins through the colour helper, so run
`/skin <name>` in Claude once first. Without a helper they say so and do nothing. Their "Remove skin" choice also ends
the helper (like `/skin remove`), so after it the next skin needs `/skin <name>` in Claude again.

## What it never does

The light flavour only sets colours through Claude's official mod colours and keeps its settings (the chosen
skin and any custom colours or saved skins) on your Mac. It opens no debugger and runs nothing outside Claude Code. The rest of this section is
about the full flavour.

- It never patches Claude's files and never changes Claude's settings, including Appearance.
- It never clicks the Developer menu item by itself and never applies a skin at login or when Claude restarts.
- It never sends anything off this Mac: its only connections are to Claude on 127.0.0.1.
- It applies only its own 17 colour skins, one optional type sheet and optional fonts. Skins change colours only. The type sheet sets
  project headers to 14px at weight 400 or 500, in the main text colour or the accent colour, draws one thin accent
  stripe beside the open chat's project, and sets the shared sidebar row text size to 13px, which can affect session
  names and other sidebar text. Fonts set the family, size and weight of chosen parts, from fixed tables of eleven
  fonts, sizes and weights; no font file is loaded. Nothing is hidden or renamed.
- It never takes screenshots in normal use.

## Remove it completely

Light flavour: `/skin off` (it stays off; **Remove colors** in Settings > Appearance lasts only until the next session
starts), then in Terminal
`claude plugin uninstall reskin-light@reskin-for-claude`.

Full flavour: to stop using Reskin but keep it installed, type `/skin band off`, then quit Claude completely (Cmd+Q). To uninstall it:

1. Quit Claude completely (Cmd+Q). That removes the colours, the fonts, the headers, the helper and any open debugger.
2. In Terminal, run `claude plugin uninstall skin@reskin-for-claude`, then open Claude again.
3. Optional: turn Developer Mode off again from Claude's Help menu, if you do not use it for anything else.
4. Optional: delete Reskin's own folders, `~/Library/Application Support/claude-skin/` (helper files and the last skin
   name) and `~/Library/Logs/Reskin/` (the log).

## If something goes wrong

- Claude sometimes restarts on its own to install an update. With the full flavour the skin is then gone until you
  run `/skin` again; nothing is broken. (The light flavour's colours stay on after a restart.)

- Click **Developer > Enable Main Process Debugger** only while a Reskin card or run asks you to. After the run, never
  click it again: a click then opens the debugger with nothing watching it. Near the end of a click run, if enough
  time is left, Reskin waits 5 seconds and looks at the closed debugger once more; if it finds it open again, it warns
  you, tries to close it and checks the result. This is a single extra look, not a watch after the run ends: if you
  clicked later, quit and reopen Claude.
- If a run warns that the Developer menu item may still show a tick, do not click it (a click opens the debugger
  again). Quit and reopen Claude instead.
- `lsof -nP -iTCP:6665,9229 -sTCP:LISTEN` prints nothing when the debugger is closed (newer Claude uses port 6665,
  older Claude 9229).
- `/skin log` shows the last five runs. The full log is `~/Library/Logs/Reskin/skin.log`. Known secret formats are
  removed from it, but that is a filter, not a guarantee: read an entry before you share it.
- `/skin check` reports `FAIL` or `structure changed` when a Claude update changed what Reskin paints, with a `Repair:`
  line.
- Exit codes of `skin-auto.mjs`: 0 ok, 1 failed, 2 usage, 3 port not confirmed closed (quit and reopen Claude), 4 took
  too long, 5 refused before changing anything, 6 a throwaway Chrome could not be confirmed ended, 130 interrupted.
- Report a bug with the issue form. Report a security problem privately: see [SECURITY.md](SECURITY.md).

Reskin is a hobby project. When a Claude update breaks it, fixing that comes first; everything else is best effort.

## Tested with

Only what was run by hand on a real Mac is listed. Everything else is untested. Older rows record colour checks on
earlier builds; they do not establish type compatibility. Type checks are listed explicitly.

| Claude desktop | Mac | macOS | Chrome | Node | What ran | Result |
|---|---|---|---|---|---|---|
| 18.19841.1 | MacBook Pro 14-inch, M4 Pro | 27.2 | running | 26.10.0 | development copy of 2.4.0 (installed as 2.4.1, not from this repo): full flavour, the first tick through the new debugger port 6665, then Nord from the band and Google Sans from the fonts card through the colour helper, debugger confirmed closed | passed |
| 5.11492.5 | MacBook Pro 14-inch, M4 Pro | 27.2 | not running | 26.10.0 | development copies of 2.3.0 (not from this repo; 2.3.1 no longer runs the two together): both flavours together in dark, the Custom tab showing the colour fields, colours showing as typed, a skin saved under a name, picked from the Skins menu and from `/skin <name>`, the full flavour's colours turned off for it | passed |
| 5.11492.5 | MacBook Pro 14-inch, M4 Pro | 27.2 | not running | 26.10.0 | development copies of 2.2.0 (not from this repo): full flavour, `/skin oled` with Geist and bold headers, `check` in dark with colours matching (light half not checked); light flavour, oled colours read back from the window in dark | passed |
| 5.11492.5 | MacBook Pro 14-inch, M4 Pro | 27.2 | not running | 26.10.0 | development copies of 2.1.0 (not from this repo): light flavour, all 16 skins in light and dark, colours read back from the window, every Code tab session following one switch, still on after quitting Claude; full flavour, `/skin kanagawa` colours read back in light, and `check` in light with every font, size and weight line and the project headers matching (colours off for that check) | passed |
| 5.11492.2 | MacBook Air 13-inch, M3 | 27.2 | not installed | 26.13.0 | the public 2.0.0 install from this repo (Nord): `check` in dark and in light with colours, project headers, every font, size and weight line and the sent-prompt line matching; the colour helper was already running, so no debugger was used | passed |
| 5.1231.0 | MacBook Air 13-inch, M3 | 27.2 | not installed | 26.13.0 | the public 2.0.0 install from this repo (final package; Dracula): plugin switched from a development copy, `tick`, `check` in dark with colours, project headers, every font, size and weight line and the sent-prompt line matching; debugger confirmed closed, still closed 5 s later; light half not checked | passed (dark) |
| 4.23118.1 | MacBook Pro 14-inch, M4 Pro | 27.2 | not running | 26.10.0 | the public 2.0.0 install from this repo (Dracula): `check` in dark with colours, project headers, every font, size and weight line and the sent-prompt line matching; the colour helper was already running, so no debugger was used; light half not checked | passed (dark) |
| 4.23118.0 | MacBook Air 13-inch, M3 | 27.2 | not installed | 26.13.0 | a development copy of this release (not from this repo; before the see-through-box fix and the second look): `tick` (door open 1.8 s, then closed), `check` in dark and light, the band (Skins, Fonts, Sidebar) by eye including a narrow window, kanagawa, `/skin verc` refused | passed |
| 4.16336.0 | MacBook Pro 14-inch, M4 Pro | 27.2 | not running | 26.10.0 | an earlier development copy of this release (not from this repo; before the two new fonts, the sent-prompt fonts, the second look and the health check's skipping of see-through boxes): the band (`tick kanagawa` from its setup button with the fonts coming back, Skins Apply with the "Now on" line, Fonts, Sidebar), kanagawa seen in dark and light, `/skin verc` refused; earlier development copies: `tick` with type on, the `/skin fonts` row (all parts set: chat text, sidebar rows, project headers, everything else), `check` in dark with every font, size and weight line matching | passed |
| 4.4212.0 | MacBook Pro 14-inch, M4 Pro | 27.2 | installed, not running | 26.10.0 | the 1.1.0 build (from a development copy, not from this repo): `tick`, `check` in light; type: `/skin type on` and `/skin type off`, bold headers seen by eye with Dracula and with no skin (no skin in dark and light), `type: on when last set` after a restart | passed |
| 4.29.0 | MacBook Pro 14-inch, M4 Pro | 27.2 | installed | 26.10.0 | the public 1.0.0 install from this repo: `tick`, `check` in dark and light | passed |
| 3.6556.1 | MacBook Pro 14-inch, M4 Pro | 27.0.1 | installed, not running (Chrome started by the click) | 26.10.0 | an earlier build (from a development copy, not from this repo): `tick`, `check` in dark and light | passed |
| 2.42304.2 | MacBook Pro 14-inch, M4 Pro | 27.0.1 | installed | 26.10.0 | an earlier build (from a development copy, not from this repo): `tick`, `check` in dark and light | passed |
| 2.42304.0 | MacBook Pro 14-inch, M4 Pro | 27.0.1 | installed | 26.10.0 | an earlier build (from a development copy, not from this repo): `tick`, `switch`, `check`; with the build before it, all 16 skins seen in dark and light | passed |
| 2.42304.0 | MacBook Air 13-inch, M3 | 27.0.1 | not installed | 26.7.0 | `tick` and `switch` with an earlier build and the earlier skin set | passed |

Untested: any other Claude version, Intel Macs, macOS before 27, menus in a
language other than English. Claude's internal page structure changes often; `/skin check` exists to notice when an update
breaks a skin, and `skin/skin-tool/tested-versions.json` lists the Claude versions the skins were seen working on.

## Known limits

| Limit | What you get instead | Where | Test |
|---|---|---|---|
| A Claude update can break the skins at any time | `/skin check` says `FAIL` or `structure changed`; the report names Claude's version and says when it is not one of the tested ones | `judgeHealth` in `skin-lib.mjs` | `health-check.test.mjs` |
| After a run, only five colours are sampled | "sampled colour checks: N of M passed (U unknown)". Unreadable samples count as unknown, never as a pass | `judgeChecks` in `skin-lib.mjs` | `two-choice.test.mjs`: "sampled colour checks: real presets, ..." |
| Hover colours as painted and pop-up menus are not checked by the tool (`/skin check` reads only the hover colour's token value) | Look at them | none | none |
| Some blue stays Claude's blue: named blues, charts, tinted tags, the drag-and-drop highlight | Left alone on purpose | accent rules in `make-presets.mjs` | `accent.test.mjs`: "named blues, clay, charts and tint colours are left alone" |
| The helper ends when Claude quits | `/skin status` offers to reapply the last skin, which needs one click | `liveSession` in `skin-lib.mjs` | `two-choice.test.mjs`: "client: liveSession is active only for the very Claude process ..." |
| Any program running as you can command the helper or fake its answers | `/skin` talks to the helper through files in your user folder, so another program running as you could change them; quitting Claude always ends the helper | colour helper in `skin.mjs` | `security.test.mjs`: "a removal through the helper is reported ..." |
| Without Chrome, Claude is frozen and the debugger stays open until you click OK on its message | The card tells you to click OK; no timer can run sooner. The skin step waits for Claude (`PATIENT_MS` in `skin.mjs`) | `tickRun` in `skin-auto.mjs` | `shorter-door.test.mjs` |
| The project headers rely on Claude's sidebar structure, which can change | `/skin check` reports matching header counts when available. No matches may mean there are no project headers or Claude's sidebar changed. The check does not verify the headers' actual size, weight or colour; look at them. `/skin type off` removes the type changes | `typeLine` in `skin-lib.mjs` | `type-slot.test.mjs`: "typeLine: the check reports what the pages show" |
| The current-project highlight (accent and left stripe) needs the open chat's row in the page | Claude keeps a folded project's rows in the page, so it normally stays; if Claude ever stops doing that, the header shows the main text colour until the project is opened | `type/sidebar-headers.css` | none (seen live) |
| The Developer menu item is found by its English name | If it cannot be found to clear the tick, the run says so | `UNTICK` in `skin.mjs` | `security.test.mjs`: "UNTICK clears the tick without clicking ..." |
| If the debugger cannot be confirmed closed, Reskin stops | Quit and reopen Claude | guardian in `skin-lib.mjs` | `skin-tool.test.mjs`: "the guardian: closes on unknown or open, ..." |
| Near the end of a click run (when enough time is left), the debugger is looked at once more after a 5 s wait; that look can be skipped when time is short, and a click on the menu item after the run ends is not noticed | Never click the item after a run; if you did, quit and reopen Claude | `secondLook` in `skin-lib.mjs`, `doCleanup` in `skin-auto.mjs` | `shorter-door.test.mjs`: "cleanup: the second look runs for tick runs that saw the port, ..." and "secondLook: skipped ..." |
| `/skin check` skips the small boxes Claude itself keeps see-through (exactly `!bg-transparent` or `bg-transparent!`), because no skin can colour them | Those boxes keep Claude's look. Other eligible boxes can still be sampled, and a sampled wrong colour fails; the check does not inspect every box | `FORCED` in `skin.mjs` | `health-check.test.mjs`: "judge: a raised panel that is read and shows the wrong colour fails ..." |
| Running `skin.mjs` directly has no guardian and no run lock | For developers only; use `skin-auto.mjs` or `/skin` | `skin.mjs` | none |
| Memory and CPU cost was measured by hand on one Mac (M4 Pro), one long chat and test pages; not on 8 GB Macs, many windows at once or days of use | Measured on real Claude: window memory within a few MB of no skin, and no extra CPU at rest. Each skin switch used about 0.1 to 0.15 s of CPU on a very long chat (once 0.57 s). On test pages only: streaming text cost the same with or without a skin, and a Light/Dark switch cost a little more on ordinary test pages, but about 2.5 times as much on a worst-case test page (0.2 s against 0.08 s). Scrolling and the helper's own idle cost were not measured. The helper checks its folder once a second while Claude runs, even with colours off; `/skin remove` stops it | colours set on every page element (`*` rule) in `make-presets.mjs` | none |
| Light flavour: Claude's mod colours reach the Code tab only | The Chat tab, fonts, sizes and headers need the full flavour instead (pick one) | `reskin-light/hooks/register.tsx` | none (official limit) |
| Light flavour: Claude refuses a whole theme if any text is under 3:1, so nine dark halves differ from the full flavour (most slightly, One's warning colour clearly); the sidebar, selected row and status dots are Claude's own shades of the skin's colours | Near-identical colours | `reskin-light/hooks/skins.ts` (generated from the presets) | `reskin-light/tests/reskin.test.ts`: "every skin is one Desktop agrees to paint, in Light and Dark" |
| Light flavour: in split view the second pane draws no theme | The window shows the main pane's skin | none | none (seen live) |
| The log filter removes known secret formats only | Read an entry before you share it | `skin-log.mjs` | `run-log.test.mjs`: "redaction: every known format ..." |

Test files are in `skin/skin-tool/tests/` (`node --test --test-concurrency=1 'tests/*.test.mjs'`, about 2 minutes) and
`skin/tests/` (`claude plugin test skin`), and for the light flavour `reskin-light/tests/` (`claude plugin test reskin-light`).

## Credits and licence

Reskin is MIT licensed ([LICENSE](LICENSE)). Every colour scheme belongs to its authors: sources in
[`ATTRIBUTION.md`](skin/skin-tool/ATTRIBUTION.md), their licence texts in
[THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

Thanks to [miniLV/Anthropic-codex-theme](https://github.com/miniLV/Anthropic-codex-theme), which gives OpenAI's Codex
a Claude-style look. It sparked the idea of going the other way: colour skins for Claude. Reskin uses none of its code
or colours.
