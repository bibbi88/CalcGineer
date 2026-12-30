# CalcGineer: handoff for a new chat

CalcGineer is a worksheet-style engineering calculation sheet that runs in the browser (one self-contained HTML file). It's built for a teacher who also hands out exam versions to students (Moodle + Safe Exam Browser). The interface is in English; the formula library and examples are partly Swedish.

**Standing rules (the user's wishes, current as of 23 Nov 2026):**
- Each round: deliver calcgineer.html only (dist/calcgineer.html, sent as a file). No new version number until the user says so.
- When the user asks for a version: bump electron/package.json, the help's version line (src/help.html: "CalcGineer x.y.z (build yymmdd)" and "Updated dd Month yyyy"), the Flatpak metainfo <releases>, CHANGELOG.txt ("Next version (not released yet)" → the number; the package list at the top names the new file names), HANDOFF.md and the spec's version line. Then commit and push to main: GitHub Actions builds and publishes the Release when electron/package.json's version has none yet (the session's proxy refuses tag pushes and ref creation, so the workflow tags v<version> itself; by hand: POST actions/workflows/release.yml/dispatches with inputs publish=true) (see 'GitHub' below), with a zip `CalcGineer-x.y.z.zip` holding: CalcGineer-Setup-x.y.z.exe (Windows installer), CalcGineer-x.y.z-Portable.exe, CalcGineer-x.y.z-x86_64.AppImage, CalcGineer-x.y.z.flatpak, calcgineer.html, modules/ (calcgineer-coolprop/beam/gears/machine.cgmod), formula-libraries/ (calcgineer-example-formulas.json, 51 formulas; calcgineer-former-default-library.json, 63), examples/dynamic-parameters/ (beam-design.cgcl, params.txt, ipe.csv, steel.csv), CHANGELOG.txt, WINDOWS-CHECKLIST.txt.
- Keep updated every round: CHANGELOG.txt ("Next version (not released yet)" section), this HANDOFF.md, and the two specs below.
- No backward compatibility required yet. Use tokens efficiently (grep, don't read app.html whole).
- Tests: `python3 run_tests.py quick [words]` while iterating (test.py + test_round15.py + suites whose names contain the words, under a minute), `medium` when a feature is done (all but test_palette/test_typeset/test_libfile, ~3.5 min), `full` before a delivery (~11 min). Runs 3 suites at a time (-j N), slowest first (test-out/timings.json), reruns a failed suite once on its own (typing tests are timing-sensitive under load), outputs in test-out/o_<suite>.txt. Add new checks to test_round15.py (or a newer round file listed in QUICK).

**Round 3 (25 Nov 2026, on dev): units, Preferred units, suggestions, library tweaks.** engine.js: PREFERRED + setPreferredUnits(list) (exported; evaluateNow calls eng.setPreferredUnits(prefUnitList()) before evaluateSheet), noAngle(d), toUnit(v,u) (v.to or angleFree), pickReadable(v, list) (number 1…1000 best), preferredFor(v) (same dimensions, else same without the angle; a torque — energy with N/lbf in it or energy per angle — uses only torque-like preferred units (N*…), and an energy per angle with none listed falls through), TORQUE family ['N*mm','N*m','kN*m','MN*m']. tidyUnit: preferred first (not for values typed as they are: skipAutomaticSimplification), one unit → unchanged, angle in the dimensions → the named unit without the angle (energy/angle → TORQUE), energy with N → TORQUE (was: returned v, which math.js could print as cal). SHOWN WeakMap/shownOf(scope): a def's shown value (after = unit) is kept; substTex uses it for the variable (v.to(shown units)), else tidyUnit for a multi-unit value. Exported tidyUnit too. app.html: Preferred units block before centerSheet (prefUnitList, setPrefUnits → record/save/evaluate, renderPrefUnits draws #prefBar: .pu-tog, .pu-chip with ×, .pu-add (unitValid + value not null), .pu-hint; prefs.puOpen = unfolded); #prefBar sits in .sheet-wrap before .sheet, centerSheet sets its marginLeft/width; state.prefUnits is in DOC_KEYS, the undo snapshot, the .cgcl file (prefUnits) and the file loader; renderPrefUnits at start and in showDoc; F1 there → '@preferred-units' (help #preferred-units). fittingUnitsOf: preferred first, units equal apart from the angle fit too, torque (energy per angle) lists N* first; UF_EXTRA has more units. Suggestions: sheetKnownNames() (every line's known entries + kind 'def' names), nameMatches compares toAscii() spellings (η_ = eta_) and adds names defined below ({ type:'var', below:true }, shown "defined below"). Library: fCat(f) ('' = no category, directly in the library; missing = 'Other') replaces every `category || 'Other'`; catsOf never lists ''; renderLibInto puts cats '' first as div.cat.cat-root (in edit mode always, with p.root-drop shown while #libList.dragging-f), placed first in the list; libDropTarget/xTarget know .cat-root and the .ls-head (→ cat ''); moveFormula/stepFormula ('' before the first category)/copyIntoLibrary/save dialog (empty = no category, placeholder says so) handle ''; formula menu has "Move out of the category". Import panel: impTarget() (IMP.target uid, the Import into select, set to the library dropped on/imported into), impHas looks only there; IMP.done no longer greys. ☰: 'export' (setSelMode(on, 'export') → #selBar[data-purpose] hides Create exam) and teacher-only 'exam'; 'select' kept in libMenuAct for the edit bar. libMenuAct(a) shared with the header's contextmenu (openMenu). Selection Export writes a .cgfl. Category rename: renameText/renameTextFor keep the typed text over redraws, a blur within 400 ms of the box appearing refocuses, the section's slot is activated before renaming, renameCategory redraws when nothing changed. __cgLib().libs[].fcats for tests. test_units.py (new, in runall.sh); test_libfile.py +8 checks (root formulas, header menu, greying per target). Follow-up the same day: copyIntoLibrary's place() had its if/else broken by the '' change (a formula dropped on a category got catName-style nesting "Geometry › Geometry") — fixed. The xDrag drop handler is async now: formulas (not a category) dropped with t.cat === null whose categories the target lacks → libAskNewCats(missing, name) (#dlgLibNewCat made on the fly: make | root | cancel); 'root' → into ''. Library title: slot.title ('' = none); libFileLabel(s) = the file name without extension, libDisplay(s) = title || libFileLabel; libText writes name (the display name, as before) and title (only when set); parseLibText returns title; libAdd takes data.title; the work copy keeps title. renameLibrary(s) (input.ls-rename in the header; dblclick on .ls-name or header menu Rename…; empty or the file's name → no title; marks dirty). test_libfile.py section 8c (8 checks). Next follow-up (25 Nov afternoon): Preferred units redone per kind. engine: PREFERRED is {kindKey: unit}; setPreferredUnits(map) (an array is turned into a map); kindOf(v | unit string) → {key, label}: key 'T:'+dims (torque: energy with N/lbf or an energy per angle) or 'D:'+dims without the angle ('D:' with only the angle = Angle); preferredFor = toUnit(v, PREFERRED[kind]); perUnit(t) turns 1/K, 1/(m*K) into K^-1 forms (applyTarget); noPrefixGuess keeps the written prefix of a single unit to a negative power. app: #prefSec (between #libList and .lib-foot) drawn by renderPrefUnits(force) (after every evaluation via setTimeout, in showDoc, at start; not while a .pu-in has the focus; puSig skips identical redraws); libUnitDefaults() (most used unit per kind in the open libraries' result.unit ×2 and variables[].unit ×1, cached), prefs.unitDefaults (grey rows), docPrefUnits() (state.prefUnits, now an object; arrays converted), prefUnitsInUse() = lib < user < doc → eng.setPreferredUnits; docKinds() from each line's value/shown (not known: that has constants like g); prefUnitsForFile() = doc choices + the unit of each kind the document uses (written as prefUnits in the .cgcl); setPrefUnit(key, unit, forDoc) (doc: record/save; else savePrefs), redraw deferred. A torque row accepts energy units (key.slice(2) compared). The old #prefBar above the page is gone. Library: #libActs (ibtn toolbar-style buttons: #libSaveAll + #libSaveMore → #libSavePop (position fixed, viewport coordinates), #libOpenBtn, #libEditTop (label Edit / Stop editing)); #libEditImp in the edit bar; #libEditDone hidden; .ls-unsaved in headers (syncLibFile). Formula ↑↓ (.row-arrows on .f-item) removed. The formula dragstart only slides an overlay library away when not editing (that broke dragging in an unpinned library, e.g. the desktop program). mlSupBox also gives an emptied subscript (after Backspace/Delete) its placeholder box. test_units.py rewritten for the section (+1/K, subscript box); test_libfile.py checks the new buttons and no arrows. Then: #libOpenMore (▾ by Open) → #libOpenPop (Open…, recent libraries not open; data-lo). #libBin (above #prefSec): shown with libEl.lib-dragging, set by a capture dragstart on #libList when libEdit and libDrag has id or cat (a category's dragstart stops propagation, hence capture); drop → deleteFormulas([id]) or deleteCategory(cat) (both undoable); cleared in the document dragend. .lib-head top padding 8px. test_libfile: Open ▾ and bin checks (mouse-step drags: drag_to can't aim at the bin, which appears mid-drag). fillLibMenu now: (active) Save as…, Rename… ('rename' → renameLibrary), Close; New library; Open… only with no library; Import, Export; teacher items. test_libfile's menu() helper routes open/edit/save/saveall/recent to the buttons (save via the active header's right-click menu). Dev builds: dev-build.yml has a linux job (electron-builder --linux dir, then ci/flatpak-bundle.sh … dev): the 4th argument "dev" renames every skeleton file and id to io.github.calcgineer.CalcGineerDev, the command and launcher to calcgineer-dev (make-dev.py's linux executableName), Name to CalcGineer Dev (first <name> only in the metainfo), MimeType to the library type only; the prerelease also carries calcgineer-dev.html. Desktop drag fix: Electron cancels an HTML drag whose page changes inside dragstart (category drags didn't change anything, formula drags added #libList.dragging-f, which shows the root drop place and moves the list, or removed libEl.show) — the web page in Chrome was unaffected. The formula dragstart now does those in a setTimeout(60) (only while dragFormula is set). endLibDrag() is called from the document's dragend AND from a capture drop listener (setTimeout 0), because a drop that redraws the list removes the source element and its dragend never reaches the document. test_electron_drag.py (not in runall: Xvfb + python-xlib + the Electron zip) drives the real program with XTest; it showed dragstart → dragend at once before the fix. tidyUnit applies preferredFor also to values with skipAutomaticSimplification (typed with units). pasteText → latexPasteToText(t): $$…$$, \[…\] or $…$, or text with \textcolor/\coloneq/\cdot/\frac/…, goes through CGTex.fromLatex(mlUncolor(…)). The help's "a value typed as it is is shown as typed" no longer holds.

**4 Dec 2026: Areas for presentations.** Area inspector → Export for presentations: buildLiveHtml(reg) = the app (like buildAppCopyHtml, library empty, no help) + `<script type="application/json" id="cgLive">{sheet: sheetFileData(), area: index among areasInOrder(), title}`. At start LIVE (not with EXAM): body.live hides all chrome, STORE 'calcgineer:live', dataLoad {}, tabPassive true (so save/keepText do nothing), savePrefs/persistLib return, no terms; liveStart() opens the sheet through #openFile, expands the Area, liveFit() zooms it to fit the window and cuts .sheet-wrap to it (#area=N in the URL picks another Area). renderSheetCanvas(scale) is the PDF export's drawing, shared; areaPictureBlob crops it to the Area (expanding a collapsed one for the moment). areaPicHandles (per session) for Update picture and area.picAuto (after Save). reveal.js: revealSection (data-background-iframe + data-background-interactive, URL-encoded file name) and revealDeck (CDN reveal.js@5, a slide per Area). saveNamed() = showSaveFilePicker with the chosen name back, else offerDownload. Tests at the end of test_round15.py.

**3 Dec 2026.** fitImageToMargins (double-click on a picture's corner, or Fit margins in its inspector; r.fitFrom restores). renderRowHints: the pushed-region hint is now a slim right-margin mark (.push-ghost 6 px + .push-over hatch + pill); .page-end/.page-mark no longer made. cg:show-folder (main; Linux shell.openPath of the folder, raced with 4 s) + recent sheets/libraries folder buttons (.rec-dir, .ls-dir).

**Firefox: a removed math-field (8 Dec 2026).** Firefox sends no blur to a focused element taken out of the page, so MathLive's Mathfield._globallyFocusedMathfield kept the removed field (blurred false); the next field's onFocus blurred it and model.getValue failed (model.mathfield undefined after dispose). mlBlurOnRemove (when MathLive is ready) wraps the internal Mathfield.prototype.dispose, reached through a field made for a moment: a field still focused is blurred first (onBlur({ dispatchEvents: false })). Patching MathfieldElement.prototype.disconnectedCallback does nothing (custom element callbacks are read at define time). To see it in Chromium: stop blur/focusout in a window capture listener while the field is removed.

**0.8.3 released (30 Dec 2026)** from dev (0.8.2-dev.2 + the dev web page + version bump), merged fast-forward into main. Since 0.8.2: the sheet grid has only the small squares (the --grid-major gradients are gone from .sheet and .paper; alignGrid sets two background positions), Show empty rows is on by default (prefs.showRows true unless saved as false), and the dev web page below.

**30 Dec 2026, on dev: web page for dev builds.** .github/workflows/pages.yml (Web pages; workflow_dispatch with dev_ref and dev_n, and workflow_call) checks out main and dev, builds main's PWA into site/ and dev's (after ci/make-dev.py N) into site/dev/, and deploys both (Pages is one site). release.yml's pages job now calls it (the web job no longer uploads a pages artifact); dev-build.yml's publish job ends with `gh workflow run pages.yml --ref main` (permissions actions: write), since only main may deploy to github-pages; it only works once pages.yml is on main. build.py: for a dev version (x.y.z-dev.n) the PWA gets pwa/dev-storage.js inlined first in <head> (localStorage/sessionStorage proxies and indexedDB, BroadcastChannel and navigator.locks names prefixed cgdev:, so the dev page shares nothing with the released one on the same origin), manifest name CalcGineer Dev, and sw.js KIND 'calcgineer-dev-'. pwa/sw.js: KIND; the root worker leaves …/dev(/…) alone (inDev) and doesn't delete calcgineer-dev- caches.

**0.8.2 released (15 Dec 2026)** from dev (0.8.1-dev.3 + version bump; the user asked for a bug-fix release "0.8.1.1", which isn't a valid npm/Electron version, so 0.8.2), merged fast-forward into main. Since 0.8.1: viscosity units (engine.js createUnit poise, cP, stokes, cSt; NAMED 'a dynamic viscosity' Pa s and 'a kinematic viscosity' m^2/s; UNIT_GROUPS Viscosity, UF_EXTRA). Typeset editor: Space in a power that isn't only a number selects inside it (mlNumberPower, mlPartBranch → 'wordIn'; mlSpaceGrow takes the power's base); the suggestion list reads the name from the raw text (wsrc), so \alpha is offered as α; := is the macro coloneq in CGTex.macros ('\;\char"2254\;', captureSelection) and the .cg-rel margin is gone (it shifted MathLive's selection box one place). Angles: angleAsNumber also takes a pure angle (pureAngle) as its number in radians against a plain number (+ − compare), in pow's exponent and in exp/expm1/log/log10/log2/log1p; twoPiNote(value, shown) gives r.twoPi and r.note when rad/s is shown in Hz or 1/s (or the reverse), shown as the tag "? 2π" (piTag in app.html). test_round15 now expects 1 rad + 1 = 2.

**0.8.1 released (11 Dec 2026)** from dev (0.8.0-dev.17 + version bump), merged fast-forward into main. Since 0.8.0: preferred-unit offer bubble, sketch objects and sketch libraries (.cgsl: SKLS, sklSave/sklOpen/sklRecent, work copy calcgineer:sklwork:v1, recent prefs.sklRecent with IDB slh:/DATA slcache:), Rotation tool, Moves lock (s.lock h/v/a, skLockMove for dimensions and links), lock to another sketch (s.follow {to, k v|e, i|j,t, at}, skFollow in resolveLinks), scale box as a decimal (fmtScale/skScaleK) with a grip (skDrag sgrip, skNiceScale). Electron: open/save dialogs kind sketchlib, .cgsl file association; Flatpak mime type x-calcgineer-sketch-library. Dev builds now count 0.8.1-dev.N.

**Feedback round (8 Dec 2026, after 0.8.0).** Accented names: keepLatin, mlFullName, unitAfterNumber, Create parameter (showUsug) and typeset.js (operatorname, ∫ variable, Σ/Π index, d/dx) take À-ÖØ-öø-ɏ like the engine. mathInput (text math boxes, inspector fields): operators leave a subscript (mlLeaveSubscripts, the same keys as mountTypesetEditor), and the suggestion list (proxy._typeset/_knownNames, _noCreate: no Create parameter). showUsug: a subscript starting with a digit (F_1) reads the whole name. Text: Ctrl+B/I set r.ns.bold/italic (noteEffective/NOTE_NS_DEF shared with the inspector; noteToolsSync), then fit(). Crosshair: drawn at cross.y + 1.5·GRID (a grid crossing; text starts in the square above), crossFromPoint for clicks; arrows onto a math/text region start editing it (← ↑ end, → ↓ start; Shift passes over); sizeCanvasInner counts the crosshair (crossNeed/crossNeedLast: a page for it, gone again when it leaves); scroll-margin keeps it in view. MathLive: style.cg-sub makes subscripts upright (.ML__msubsup > .ML__vlist-t2 .ML__mathit); .msg-nm sub upright. Constants: engine CONST_COLOR #0b0c0d (cc(), isBuiltinG) on g/π/e when built in → class cnst, --const per theme (#17692C light, #6FD08C dark, #0B5A1F contrast); not coloured in the editor. body.tips-off hides .in-tipsec except .in-legal. .pal buttons 38 px.

**Formula copy/picture (8 Dec 2026, after 0.8.0).** Right-click a math region → Formula: formulaItems(id). formulaLatex joins the KaTeX annotations of the .render's <math> (no \displaystyle, \textcolor stripped, \coloneqq → :=); formulaMathML joins the <semantics> contents (class/mathcolor/style removed, <mo><mi>x</mi></mo> → <mo>x</mo>) into one <math display=block>, copied as text for Office; formulaPictureBlob crops renderSheetCanvas(3) to the .render box (+6 px). The symbolic-result items are now "Copy the result formula (as LaTeX)". window.__cgFormula for tests.

**PWA on GitHub Pages (8 Dec 2026).** The repository is public. release.yml: the web job uploads dist/pwa with actions/upload-pages-artifact; a pages job (needs release, only when publishing) deploys it with actions/deploy-pages → https://bibbi88.github.io/CalcGineer/. The user must set Settings → Pages → Source: GitHub Actions (this session can't reach the Pages API). Release notes: awk now matches a heading like "0.8.0 (date): …". Checked: dist/pwa served under /CalcGineer/ registers its worker and manifest.

**Fresh start as 0.8.0 (8 Dec 2026).** The user wants the repository public. The version was reset to 0.8.0 (electron/package.json, help, metainfo, a short CHANGELOG), and the history squashed into one commit (main = dev). Old releases and tags (1.6.62, 1.6.63, 1.6.63-dev.*) are deleted by the user (this session can't). Installed 1.6.x copies won't update to 0.8.0 (lower number): they need a reinstall. Dev builds now count 0.8.0-dev.N.

**Freeze hunt (1 Dec 2026).** User: 1.6.63 flatpak (Kinoite, Wayland) froze while adding formulas to the library; dev.3 log showed nothing before the kill. Added: electron/main.js worker_threads watcher (SharedArrayBuffer beats from main each 1 s and on page heartbeat; logs MAIN PROCESS STUCK every 10 s while stuck); page logs dialogs open/close, dragstart/dragend, library formula counts. Not reproduced in Chromium (Save to library by ⠿ drag works). KDE bug 482142 (Chromium DnD freeze on Wayland) was fixed in Plasma 6.1, so less likely.

**After 1.6.63 (1 Dec 2026).** engine.js angleAsNumber(): add/subtract/compare on two Units whose dimensions differ only in the angle drop the radian (result in the plain side's units). History squashed on GitHub (main = 1 commit); old releases/tags must be deleted by the user (the session can't).

**1.6.63 released (30 Nov 2026)** from dev (dev.16 + version bump), merged fast-forward into main. Dev builds now use base 1.6.63.

**Dev.16 (30 Nov 2026).** keepLatin()/latinSplit() in app.html: typed Latin words that spell a Greek name get a $ inside (e$ta, be$ta_p; greekIdent shows them as the Latin letters), applied in the typeset readMf, the text input getter and blur, and the Create-parameter name; the text editor's live rho→ρ conversion is off (inputEl._autoGreek, never set). test_electron_rename.py: rename+Save in the real desktop program.

**Dev.15 round (30 Nov 2026).** engine: CLEAR_RE/clearLine in evaluateSheet (clearedNames rewrites the undefined message); app: nmHtml/errMsgHtml (subscripts in messages), Delete at end in the result-box formula keydown hook, Preferred units × (prefs.puHidden for removed grey rows), prefUnitShow/prefUnitIn (°C), saveSheet: a named tab whose name differs from its file handle goes to Save as (cgDir → electron cg:save-dialog third arg `near`, the old file's folder). test_round15.py covers all of it.

**Dev.14 round (30 Nov 2026).** Category ↑↓ arrows removed (right-click Move up/down remains; stepCategory kept); `.lib-editing .pu-sec{display:none}`; `.drag-hint` fixed dark (#1d2430, white text) in both themes; xTarget handles a cross-library category over a category with before/into/after thirds (`ref`/`after`), and the xDrag drop calls placeCategory after copyIntoLibrary. test_libfile covers it (uses a 1500 px tall viewport: sticky library headers otherwise cover the drag source).

**Next version (26 Nov 2026, on dev).** On 26 Nov 1.6.63 was briefly released from main by mistake and withdrawn (main force-moved back to 1.6.62 at 90b2fd5; the user deleted the GitHub release and tag, and the 1.6.63-dev.9 prerelease). Dev stays at base 1.6.62; dev-build.yml now numbers a Dev build as one more than the highest v<base>-dev.<n> on GitHub (not the run number), so the next was 1.6.62-dev.9. Category drags between libraries: the xDrag dragstart listener on #libList is capture now (a category's summary dragstart stops propagation, so xDrag was never set and the drop fell to the in-library code, which then nested the category under a same-named new category in the source library); libDropTarget returns null outside the source library's section (.lib-sec whose slot isn't LIBF). test_libfile 8b3. Edit-mode selection: editSel (Set of ids) for editSelSlot (the active slot), editAnchor; editSelClick (plain / Ctrl toggles / Shift range in the section's DOM order), editSelShow (.esel classes, bin text, .has-sel), editDragIds(id) (the selection in library order when id is in it), moveFormulas(ids, cat, before) (one Undo), selectionMenu (right-click on a selected item when several). libDrag gets { id, ids } for a selection; the in-library drop, the bin (drop and click) and xDrag (cross-library) take ids. In edit mode a formula never opens (openId cleared, no .open/detail); .f-pen → openSaveForExisting(f). .lib-editing .lib-bin is always shown; Delete/Backspace and Escape on #libList. setLibEdit resets the selection. test_libfile 8b4. Move between libraries (30 Nov): the xDrag dragover/drop on #libList: copy = !xDrag.from (import panel) || Ctrl/Meta; dropEffect move/copy; after copyIntoLibrary, a move removes the formulas (d.ids) or the category branch (d.cat) from d.from with its own snapshotUndo, then re-activates the target; libMsg "Moved … (Hold Ctrl … to copy instead)". Formula dragstart effectAllowed is always copyMove. Pointer label: .drag-hint (fixed div in body; showDragHint(e, html)/hideDragHint(), hidden on dragend/drop/dragleave), dragWhat(d). Category placement: catDropInfo(t) → { ok, html } (inside itself / too deep → ok false: no preventDefault, no drop), zones 33 % / 67 %, #libDropBar (.drop-bar, fixed) at the summary's top (before) or the details' bottom (after), from the name's left; the old 2px inset lines are off for categories in edit mode. Tested in the desktop program with XTest (move: source 8 → 7; Ctrl: copy). Playwright's own step-by-step mouse drag (mouse.down/move/up) doesn't drop on a cross-library target here although the last dragover is accepted; locator.drag_to does — the tests use drag_to (with keyboard.down('Control') for copies).  DEV = app version has -dev.): main.js devLog(line) appends to userData/dev-log.txt (renamed to dev-log.old.txt from 400 KB); logged: start line (version, platform, XDG_SESSION_TYPE, Flatpak, graphics), "!! THE RUN BEFORE DID NOT END NORMALLY" when the previous last line isn't "quit" (will-quit writes quit), powerMonitor suspend/resume/lock-screen/unlock-screen/shutdown/user-did-*, child-process-gone, render-process-gone, unresponsive/responsive, window minimize/restore/hide/show, page loaded, page console errors (level ≥ 3, MathLive's asset note filtered), main uncaught errors, a 5 s main-process timer that is late by > 3 s, and the page heartbeat (preload cgNative.heartbeat(info) every 5 s → 'cg:heartbeat'; a 30 s gap while the window is shown is logged once, and the gap when it comes back). preload cgNative.devLog(line) → 'cg:devlog' ("page: …"): page errors, unhandled rejections, longtasks ≥ 2 s, drags not ended after 30 s or ended within 150 ms, visibility, and the diagnostic log's entries (window.__cgLog, sent once each via a WeakSet). Help menu (Dev): Copy the Dev log (devLogReport: version, OS, session, memory + the last 300 lines) / Show the Dev log file. Tested with Xvfb: a 40 s freeze and a SIGKILL show up as described. updateSaveLabel's first call (before const fileHandles) removed: it threw at every start (caught). Last round before the release: app toGreekSafe also turns names with $ (αβχλ) and Delta… back into letters; errShortHtml(short) puts the name of "… isn't defined yet / has an error above …" in span.msg-nm (maths font); long messages and fix labels go through toGreekSafe. engine: the Undefined symbol regexes take [\w$]+ (they cut alpha$$beta at the $); productParts(name, scope) (Greek pieces whole, Latin pieces split by DP into defined names, ≥ 2 parts, all defined, no _) → out.fixText (the line with the parts joined by *) + fixLabel 'Use a·b'. Ctrl+T: a capture keydown before the btnNote handler (crosshair → startRegionAtCross('"'); editing → the line below; a selection → below it; else placing mode; not from #library/#inspector/#impSide). varAfterNumber(line, scope) replaces the definition's "Also a unit name" note (also on eval lines). KIND_SUB/KIND_TIPS for the Energy/Torque rows.

**Library round 2 (24 Nov 2026, on dev): several libraries, ☰ menu, nesting, import panel, .cgfl double-click.** The block "Formula library files (.cgfl): up to three open at once" replaced step 1's: var LIBS (open libraries, panel order, max LIB_MAX 3), var LIBF = the active one (LIB_NONE() when none). Each slot { uid, open, name, handle, where, stamp, dirty, id (recent id), formulas, cats, openCats, hist, collapsed, legacy }. `lib.formulas/lib.cats`, `openCats` (now let) and `libHist` (now let) always point at the active slot: libUse(s) (libStash writes lib.* back first), libActivate(s) (+ undo buttons, .act on its section). A capture listener on #libList (pointerdown, click, contextmenu, dblclick, keydown, focusin, dragstart) activates the section's library before its own handlers run, so all old single-library code works per section. renderLibrary() draws one section.lib-sec[data-slot] per library (.ls-head: .ls-tog, .ls-name, .lfile-dot, .ls-n, .ls-x) and calls renderLibInto(body) (the old renderLibrary body; selIndex accumulates over sections); none open → renderLibStart; EXAM → renderLibInto(#libList) as before. Opening adds a slot (libAdd(data, meta, replace)); with three open libRoom() asks about the active one and replaces it; libAlreadyOpen() → just activates. closeLibrary(s), saveLibrary(asNew, s), saveAllLibraries(), libConfirmLeave(s, why). Work copy 'calcgineer:libwork:v2' { at, libs:[…] }; LIB_RESTORE restores all of them; prefs.libOpenIds = the open ones (reopened at start with the setting). ☰: #libMenuBtn (+ #libMenuDot when any is unsaved) → #libMenuPop filled by fillLibMenu (data-lm: save saveas close saveall open new recent import edit select appcopy); the old footer row (.lib-foot .lf-row: Edit/Select/Import, fold) is hidden by CSS but its buttons stay for the code; #lfile, Save ▾/Open ▾ and their pops are gone (#bkApp is a hidden button). Edit bar: #libEditSel (Select), #libEditDone now reads Stop editing. Categories are paths with CAT_SEP ' › ', CAT_DEPTH 3 (catParent, catLeaf, catDepth, catAncestors, catTree next to catsOf; catsOf adds parents before children). renderLibInto nests the details (a subcategory before its parent's own formulas; label = leaf when the parent is drawn), arrows/Move up/down among siblings (stepCategory), placeCategory (a branch moves whole), repathCategory, nestCategory(cat, parent, ref?, after?) (≤3 levels, not into itself), addCategory(after, inside), rename/delete take the branch. In edit mode the summary is draggable (by the name); libDropTarget for a category: heading top 28% before, bottom 28% after, middle into. Between libraries: xDrag (set in a #libList dragstart listener, or by the import panel); capture dragover/drop on #libList for a section other than the source → copyIntoLibrary(slot, fs, into, catName) (formulas: into the category dropped on or their own; a category: its branch, below `into` or at the top; duplicates left out (sameFormula), taken ids renamed; Shift moves single formulas). Import panel: aside#impSide (moved to body, fixed beside the library; ids impTitle, impHint, impSideList (not impList: the old dialog has that id), impInto/impIntoSel, impSelBtn, impGoBtn, impClose), IMP { name, formulas, cats, sel, selMode, open, done }, openImportPanel/closeImportPanel/impRender/impHas (greyed when in any open library or imported); importLibraryData opens the panel (the old dialog only in exams). window.__cgImport() for tests. Desktop: .cgfl in isSheet (argv/second-instance/open-file), allowOpen remembers it as a library, page onOpenFile routes .cgfl to window.__cgOpenLibraryHandle; electron/package.json fileAssociations has cgfl (application/x-calcgineer-library); ci/make-dev.py keeps only the cgfl association for Dev; Flatpak mime xml and .desktop MimeType have it too. test_libfile.py rewritten (56 checks: menu, three libraries, fourth replaces, fold/close, drag between libraries, nesting by drag, edit bar, import panel incl. a category, Firefox, settings, restore, legacy, server); test_v155/test_v157 follow the menu and the panel. Not run here: the desktop double-click (only node --check) and Windows. Settings are now mirrored: savePrefs() stamps prefs._at and also writes DATA 'prefs' (IndexedDB); libWorkSave also writes DATA 'libwork'. Reason (found with a trace): a page reloaded in Chromium can be handed an older localStorage even seconds after a write, and then saves that older copy; startLibrary's async part takes the newer of the two for the library settings (libReopen, libOpenIds, libLegacyShown, libRecent…) and the unsaved-changes copy before deciding what to reopen or offer. Other settings still come from localStorage alone.

**CalcGineer Dev (24 Nov 2026):** `.github/workflows/dev-build.yml` runs on every push to dev (not for .md/CHANGELOG-only changes; newer pushes cancel older runs) and by hand: `ci/make-dev.py <run_number>` turns electron/package.json into CalcGineer Dev (version <base>-dev.<n>, name calcgineer-dev, productName/appId CalcGineer Dev / fi.calcgineer.dev, no file associations, nsis only, artifact CalcGineer-Dev-Setup-${version}.exe, publish channel dev → dev.yml), then build.py, test_engine + test.py, electron-builder --win nsis on windows-latest, and `gh release create v<version>-dev.<n> --prerelease` (Setup exe, .blockmap, dev.yml); only the newest 3 dev prereleases are kept (--cleanup-tag). Own data folder (%APPDATA%\CalcGineer Dev), own install folder, own single-instance lock, so it runs beside the normal program. main.js: a -dev. version sets autoUpdater.allowPrerelease (channel dev comes from app-update.yml; don't set updater.channel: it allows downgrades). The page marks a -dev. version: body.dev-build (DEV before the version by the logo, title CalcGineer Dev). Checked here with a Linux AppImage of the dev config (dev-linux.yml, app-update.yml channel dev); the Windows dev installer is only built on GitHub.

**Branches (from 24 Nov 2026):** development happens on `dev` (github.com/bibbi88/CalcGineer, branch dev): commit and push each round there. `main` holds released versions only: for a release, raise the version on dev, then merge dev into main (fast-forward) and push main; the workflow publishes because the version in electron/package.json changed. Pushes to dev build nothing on GitHub.

**Unreleased on dev (24 Nov 2026): the formula library as a file, step 1 of 4.** Plan agreed with the user: (1) library as a file .cgfl: New/Open/Save/Save as/Close/Recent, unsaved dot + question, start setting — DONE; (2) categories inside categories (a path per formula, at most 3 levels), categories dragged by their name in edit mode, nesting by dropping onto a category; (3) the import dialog with two panes (the other file's tree with checkboxes on the left, this library on the right to drop into); (4) help/tests polish, old .json libraries converted on open. User's choices: start with no library open (Settings → Open the last formula library when CalcGineer starts, prefs.libReopen); sheets don't carry formulas any more (myFormulas gone); compact but feature-rich look. app.html block "The formula library is a file (.cgfl)" (after the bkApp listener): var LIBF { open, name, handle, where fsa|native|dav|download|null, stamp, dirty, id, restore, legacy }; libText (JSON { app, kind: 'formula-library', format: 1, name, appVersion, savedAt, categories, formulas }), parseLibText, libStampOf (dav: srvStamp; desktop: cgNative.statFile; fsa: getFile().lastModified), libApply, libStartUntitled (persistLib starts an untitled library when formulas arrive with none open), syncLibFile (header #lfile/#lfNameTxt/#lfDot/#libSaveLbl, search hidden, Edit/Select .lf-off), libAskUnsaved (#dlgLibUnsaved made on the fly), libConfirmLeave, prefs.libRecent [{ id, name, where, path, root, at, n }] (+ prefs.libRecentAt, mirrored in IndexedDB DATA 'libRecent' and merged at start because Chromium can hand a quickly reloaded page older localStorage), handles in IDB 'lfh:<id>', a copy of each in DATA 'libcache:<id>' (Firefox entries and unreachable files open from it, stamp '(copy)' so Save asks before replacing), openLibrary (server dialog → showOpenFilePicker {cgKind:'library'} → #libOpenFile), openRecentLibrary(r, quiet), newLibrary, closeLibrary, saveLibrary(asNew) (conflict via askChanged on #dlgSrvConflict; server dialog with ext 'cgfl'; showSaveFilePicker; else askFileName(name, 'library') + offerDownload and a one-time Firefox tip), renderLibStart (start view in #libList: New, Open, Unsaved changes from last time, The library kept in this browser (old calcgineer:library, prefs.libLegacyShown), Recent, Load the example formulas), Save ▾ #libSavePop (save, saveas, new, close, teach-only #bkApp), Open ▾ #libOpenPop, Ctrl+S/Ctrl+O captured on the library, beforeunload when dirty, startLibrary() (a copy with BUILTIN_LIBRARY opens it; else reopen setting unless there are unsaved changes from last time). Working copy in localStorage 'calcgineer:libwork:v1'. Gone: the browser library (calcgineer:library is only read for the one-time offer), the account library, askLibConflict, the backup row/menu (#myBackup, #backupPop, Export). __cgSaveForClose saves the library too. serverDialog takes o.ext / o.what / o.title. Desktop: cgNative.openDialog(kind)/saveDialog(name, kind) (library dialogs, prefs.json libDir/libFiles), statFile (cg:stat, allowed files), libOpenRecent (cg:lib-open-recent); writing a .cgfl doesn't touch the sheets' recent list; the close question is generic. Not done yet: .cgfl file association (double-click). The desktop dialogs were not run here (only node --check). Help: #library-backup rewritten as "Open and save a formula library" (F1 context @library-file). test_libfile.py (36 checks, in runall.sh; fake in-memory file handles for the Chrome path, real downloads for Firefox-like, nginx for the server folder); test_server.py's main is guarded so it can be imported.

**Specs (Claude Docs, keep them current):**
- Function specification (whole app): https://claude.ai/artifact/VS19LNXzAQTcYqizeTL5HJ (version line says 1.6.62).
- Text box function specification: https://claude.ai/artifact/1UYvDujomrbfUvWbcik6Je (sections 1–9: creating, typing, math in braces, Greek, formatting, inspector, errors, stored form, keys).

**Setting up in a new workspace:** unzip the project to /home/claude/proj/kit (the tests open file:///home/claude/proj/kit/dist/calcgineer.html), install the libraries (`cd .deps && npm install`; see "Setup in a new workspace" below), `pip install playwright --break-system-packages && playwright install chromium`, then `python3 build.py` and `python3 test.py`. `bash runall.sh` runs all suites (outputs in test-out/). The Flatpak bundle's frame (metadata, launcher, desktop file, icons) is in flatpak/bundle-skeleton/app: copy it to a work folder and put linux-unpacked in app/files/main.

**Build machines (not in the zip; rebuild in a new workspace):**
- Electron: a folder with dist/electron copied in (`app/`, `build/`, `main.js`, `preload.js`, `package.json`) plus `npm install` (electron, electron-builder). Linux: `env -u TMPDIR xvfb-run -a npx electron-builder --linux dir --x64`; Windows: `env -u TMPDIR xvfb-run -a npx electron-builder --win nsis portable --x64` (needs wine; Wine 9.0 aborted with free(): invalid pointer while TMPDIR was set). Rename the portable to "CalcGineer x.y.z Portable.exe".
- Flatpak: a hand-made bundle (see the Flatpak sections below): linux-unpacked → files/main, then `flatpak build-export repo app` and `flatpak build-bundle repo CalcGineer-x.y.z.flatpak io.github.calcgineer.CalcGineer`. On later rounds only resources/app.asar and the metainfo change.
- The Greek letters in texts come from @fontsource-variable/inter (in .deps/package.json); build.py embeds its Greek subset under the font name Archivo.

**State at this handoff (18 Nov 2026):** version 1.6.61 (electron/package.json), 18 Nov 2026; installers built with `env -u TMPDIR` (Wine 9.0 here aborts with free(): invalid pointer when TMPDIR is set; electron-builder runs Wine for rcedit and the NSIS uninstaller); 1.6.61 has everything listed below as "Unreleased since 1.6.60"; new in 1.6.60: mlLeftStops(mf, p) gives the atom starts left of p within p's own branch (MathLive model leftSibling walk); mlSelectBack and acceptUsug's subscript case use it (the subscript case climbs from md.at(p0) to the atom carrying the subscript instead of moveAfterParent + scanning every offset, which crossed into other branches); mlAlignTo(row, mf, at) shifts the typeset .ml-row by margins so its first glyph lands on the shown formula's first <mi>/<mn>/<mo> (measured before the row is inserted); .ml-row margin-bottom 0, math-field.ml-ed padding 0 4px, ::part(content) padding 0, hints under it get margin-top 4px. 1.6.59: the program icon is drawn from electron/build/icon.svg (rsvg-convert -w 512 -h 512 → electron/build/icon.png, copied to flatpak/io.github.calcgineer.CalcGineer.png and ~/fpk/app/{files,export}/share/icons/…): the set square on a transparent background, no filled square; the example button's library is src/example-geometry.json (8 geometry formulas, EXAMPLE_LIBRARY_TXT); src/example-library.json (51) is still copied to dist/calcgineer-example-formulas.json for the zip; typeset keydown puts ? in itself (MathLive made a fraction of Shift+/); help: keys tables (table.keys.wide) in first-calculation and typeset-editor, a script adds .snippet-note under examples. 1.6.58: enforcePages measures every height/width and canvas.offsetTop ONCE before moving (pageZones(G, count, top)); asking offsetTop inside the loop forced a full layout per push (the whole slowness on big sheets; engine + render are ~60 ms for 400 formulas); MACHINE module src/modules/machine.js + .css → dist/calcgineer-machine.cgmod (region kind mtable 'Standard table', tables threads/bolts/keys/bearings/materials/gear_m via CG.table), test_machine.py; modApi gained table(tid, t) (eng.setTable under 'mod:<module>:<tid>', returns the tbl__ expression), validName, ui(d, box, api) (help/section/field/select/row/check; CSS .mi-*); trustModule() dialog #dlgModTrust before a hand-picked .cgmod (also CoolProp) is run; Electron cg:data-watch / cg:data-changed (folders of linked files watched with fs.watch; page: syncDataWatch, polling 15 s when watched, 2.5 s in browsers); WINDOWS-CHECKLIST.txt; the diagnostic log already existed (About → Copy diagnostic log); renderModInspector sets inspMode 'mod' / inspId (it set none, so the inspector kept a module region after deselecting) and skips rebuilding for the same region unless forced (rerender); in the desktop program (window.cgNative) a MutationObserver after start rewrites "this browser" to "this computer" in texts, titles, aria-labels and placeholders (not in editors). 1.6.57: 1.6.57 (from a change prompt by a colleague, applied with corrections): src/library.json is empty; the former library is src/calcgineer-former-default-library.json, its non-CoolProp part src/example-library.json (EXAMPLE_LIBRARY_TXT in the app, loadExampleLibrary → importLibraryData → openImport; button in the empty library and help .load-example-lib via parent/opener __cgLoadExampleLib or a download of CG_HOST.exampleLib), the CoolProp part src/coolprop-formulas.json put into calcgineer-coolprop.cgmod as 'formulas' by build.py; offerModuleFormulas(m) (#dlgModFormulas) after loadCoolPropFile/loadModuleFile for any module with a formulas library; helpHost() injects window.CG_HOST {mods, exam, exampleLib} into the help (pane and tab); help topics with module (coolprop) show in the lists only when loaded (shown()), rows with data-module-row; help route(to) and its click handler show topics itself (blob:null links); STARTER removed; new sheets/docs without title block/header/footer (state.page first start, newDocPage in blankDoc; EXAM keeps); spacing 'compact' for new sheets; Enter deselects before measuring linePitch; Colour quickHl + #btnHlMore; ZOOMS to 3 (ZOOM_MIN/ZOOM_MAX); toolbar text sizes; tests wait for window.__cgStarted (no starter regions); test_v157.py. 1.6.56: 1.6.56: sketch line width list SK_WIDTHS + Other… (.sk-wnum, 0.25–40); Ctrl+\ square root (document capture keydown → insertText/mlInsert 'sqrt(|)', not AltGr+\ on Windows); \name Greek shows the \ and letters while typed (mlBsShow/mlBsDrop); the first-letter guard (mf._first) stops on any shortcut (fixed h + Ctrl+G giving hη); library footer folds (prefs.libFootFolded, .lib-foot.collapsed, label Export / Import). 1.6.55: MODULES (see "Modules" below); GEARS MODULE: src/modules/gears.js + gears.css → dist/calcgineer-gears.cgmod (build.py); gear__(id, what, k, m, z1, z2, α, x1, x2, b, n1, P, T1, η), plain numbers mm/deg/rpm/kW/Nm, rpm is 2π/min (as worksheet tools, so T = P/n); involute teeth drawn by toothPath; test_gears.py; DATA FROM FILES: table modes cols|matrix|table|params (table: only name := tbl__(id,-1); cols also defines the table under t.name when given); engine midx__ takes string indices on a matrix carrying _cgTab (tabOf/tabRow/tabCol/tabCell), lookup(T, keyCol, v, outCol?, how?, ...pairs) and interp(T, xCol, x, yCol, ...pairs) with rowFilter; strings shown as \text{}; paramGrid (name = value) and jsonGrid in readDataFile, paramLines/paramExpr; reg.table.file = {name, path, rel, hid, mtime, opts{header,unitRow,sheet}}; pickDataFile (cgNative.dataDialog | showOpenFilePicker handle kept in IDB 'dfh:…' | input), reloadTable, checkLinkedData every 2.5 s and after a sheet opens (dataPaths: rel beside the sheet first, then path); Electron IPC cg:data-dialog / cg:data-read / cg:data-stat (dataAllowed: picked files in prefs.dataFiles, or files below an opened sheet's folder); examples/dynamic-parameters (made by hand: params.txt, steel.csv, ipe.csv, beam-design.cgcl); test_data_link.py; Text with math boxes (mountRichNote, called at the end of mountNoteEditor when prefs.noteMath !== false and MathLive is ready, else after loadMathLive): the textarea stays as the hidden model (.nr-hidden; its focus/setSelectionRange forward to the box), div.note-rich[contenteditable] holds text nodes and span.nr-m[contenteditable=false] each wrapping mathInput(…, force=true); a {…} becomes a box only if CGTex round-trips it (canBox), else stays literal; ZWSP text nodes pad each box (stripped in serialize); keys Enter/Esc/Alt+arrows/edge ←→/Backspace-on-empty are re-dispatched on the textarea (forward) so onEditKey works; rich._paste is called from the capture paste listener; stopEdit/mountEditor remove .note-rich; test_notemath.py; \name Greek (mlBackslashGreek for MathLive boxes: the \ is swallowed and the letters typed after it watched; textBackslashGreek in greekify and the note editor); noteLine: {expr} value only (evaluateLine(expr + ' = ').valTex), {expr in unit}, {'expr} as written (symbolicTex/eqTex), part errors carry msg → region .error + err-msg with Define … above; Text button placing mode (setPlacingText, .place-ghost, canvas capture pointerdown); nw-handle double-click toggles ns.w ↔ NOTE_FULL_W (100000 = to the margin); sketches: skLock (double-click a tool), handles only with Select, type 'poly' (closed), s.dash false|true|'dot', both for arrows, snapping skSnap (key points skKeyPts / edges skEdges / circle) with s.links {idx: {to, k:'v'|'e'|'c', …}} resolved in renderSketches (resolveLinks), skAnchorLike, links in clipboard/files as list positions (linksOut/linksIn), SKS.grid (grid at 8 + kG, G/2 + kG); right-click finishes multi-point tools; a line/arrow clicked (< 6 px) goes into skTemp.clickMode: the end follows (clickModeEnd), the next click finishes (finishDraw), Esc/right-click/tool change cancel; an empty region being edited isn't stopped when its grip drag starts (gripDragOf keeps blur from stopping it) and typing resumes after a move; stopEdit removes a text with only its " mark; MathLive math pasted into a note or text editor (application/x-latex, or $$…$$ text) goes through CGTex.fromLatex, braces added outside {…} in notes (caret counted on _raw(), the text without its "); graph side margins from the tick label widths (tickW, pad.l/pad.r set after the ticks, plot-bg/title drawn then); ADD_KINDS data; prefs.tbText icons|side|below (default below; body.tb-below); logo version only; snap to grid: state.snapGrid (per sheet, DOC_KEYS/DOC_ONLY, file snapGrid:false), reg.free (file free:true), #btnSnap, #inSnap (syncSnapBtns), Alt-drag free, nudge 1 px; test_v155.py. Installers for 1.6.59 built here (CalcGineer Setup 1.6.59.exe; a portable CalcGineer 1.6.59 Portable.exe via electron-builder --win nsis portable --x64, renamed from "CalcGineer 1.6.59.exe" via wine + electron-builder --win nsis in ~/ebuild; CalcGineer-1.6.59.flatpak hand-made in ~/fpk, runtime freedesktop 25.08) and given as CalcGineer-1.6.55.zip with calcgineer.html, modules/calcgineer-coolprop.cgmod and CHANGELOG.txt. 1.6.54: paste while typing in a formula (capture-phase paste listener after the sheet paste handler): copied regions into an empty line are pasted as regions there, into a non-empty one refused with a message; plain text into the typeset editor goes through CGTex.toLatex and mf.insert (MathLive's own copies, application/* types, left to MathLive); test_paste.py. 1.6.53: error message under a formula stays while the pointer moves onto it (hover bridge + short hide delay; test_hover.py). 1.6.52: one CalcGineer per browser. 1.6.51: bare 0 in equations; Plot box shortcuts. 1.6.50: suggestion picked in a subscript, Ctrl+− subscript. 1.6.49: Space grows name by name inside fractions. 1.6.48: zoom slider in the inspector; brackets round fractions as typed. 1.6.47: brackets shown as typed. 1.6.46: documents, pictures and backups in IndexedDB. 1.6.45: boxed Settings, Page setup. 1.6.44: empty brackets removable, no jumping near the paper's edge. 1.6.43: Space grows to a whole bracket; d|² selects d². 1.6.42: + − × on a selection give (sel op ▯). 1.6.41: ) with a selection wraps it like (. 1.6.40: typeset selection shading back, bracket pairs removed together. 1.6.39: ← → between formulas, Space takes whole brackets, empty subscripts as red boxes. 1.6.38: libraries and fonts built in, SheetJS 0.20.3, 5 s line limit, engine test, diagnostic log. Before that 1.6.37: Latest work: startup screen, Text (was "note") fixes and naming, suggestions that open by themselves; graph export (1.6.36). The last installers (Windows Setup, Flatpak) were 1.6.52; how they were made is under "Installers" further down. The workspace folders used for them (~/ebuild, ~/fpk) are not in the zip: recreate them from dist/electron and flatpak/. Also unreleased: range template in the typeset editor (app.html: RANGE_STEP_TEX/RANGE_IN_TEX, mlRangeWordAtom, mlRangeSpan, mlRemoveRange, mlRangeSwitch, mlRangeMenu, mlRangeMacros set on 'mount'; typeset.js macros \cgto \cgstep \cgwith \cgvalues via rangeWordsTex/fromLatex; formulaFields 'unit for all' wraps (range) unit); engine rangeMulRaw is rawArgs (unit only on unitless args), texOf passes wholeVals for the count; mlAlignTo + minHeight keep the editor on the shown formula; engine solve-line check (…, solve, x without ==) returns fixText/fixLabel, app fixHtml adds a .err-fix button (handled in the .err-def click). math-field.ml-ed min-width 3ch (was 10ch); mlRangeMacros also puts a style.cg-eqb into the field's shadow root (.ML__mathbf thick, bold is used only for ==). Startup measured 17 Nov: startup window ~0.25 s after Electron ready, so a slow start is Electron itself or the system (antivirus, the portable's unpacking). Full suite passed 17 Nov. New in 1.6.61 (18 Nov): empty boxes kept as □ in the text (typeset.js: fromLatex \placeholder → id □, lexer □ → num drawn as \placeholder{}, empty subscript/sqrt index stay empty, integral variable may be □; rangeWordsTex un-colours step/in after \:; katexWords spaced \operatorname); engine: a line with □ is an 'empty box' error (range message for ranges); step/with macros have a grey ▾; showUsug hides for to/step/with/values/in; mlRangeMenu hides the name list. Greek in texts: engine noteLine loneGreek only for {'σ} (as written → text part); a lone undefined name gets msg + fixText/fixLabel ({'name}); brace parts carry bi (brace index) and val (the value); mlRangeMacros handles the ' key itself (Nordic layouts send code Backslash, MathLive took it as \): typedText ' or \cgaw at the start of a box with mf._cgAw; rich text boxes: splitUnit/unitBox/showUnitBox/boxText (listBox 'rfield nr-unit', fittingUnitsOf(part.val)); Save's arrow #btnSaveMore → #savePop (Save / Save as, .sp-note names fileHandles.get(docKey())); #btnSaveAs kept but always hidden; updateSaveLabel() (fileHandles.set/delete wrapped, switchDoc, start + setTimeout for the desktop shim) labels it Save as / Save; engine loneUnits(node, scope, params) (unit names not after a number, not $, not variables/bound vars) → r.lone/r.loneFix (markUnits writes $A) on def and eval results; app loneTag/loneHint (UNIT_WORDS), buttons reuse .err-def (data-def) and .err-fix (data-fix); test_loneunit.py; runall.sh now takes over 10 min (run the last suites alone); engine DEFS WeakMap per scope (defsOf(scope): name → defining node, set in the := branch); eval branch with ?= on a lone SymbolNode uses it (texOf + substTex of the definition) when evaluating it still gives the same valueTex; boxKeys: : → \\coloneq (b._justDefined), ? → mlTex '?'; canBox compares toAscii on both sides; note boxes get known names and (mf._cgAw, force only) a shadow style cg-nb with a text stroke, font-size 1.21em; fromLatex writes ' ?='; inspector F.noteTip, F.noteTex (details, prefs.noteTexOpen, noteLatex(text, known)); build.py embeds @fontsource-variable/inter greek (wght, normal+italic) as font-family 'Archivo' (in .deps/package.json); app noteGreek() on the note text boxes' setters (sheet ta, inspector F.note), ctrlGKey on both (skips only greekified inputs), Ctrl+G in .note-rich (contenteditable), CSS stroke on .note .inl .katex; typeset macro \cgaw (leading ' in braces; fromLatex prefixes '), mathInput texOf/keydown insert it; test_greeknote.py. test_boxes.py added (in runall.sh); sideways-jump guard after stepZoom: allowMainScroll(ms) (var cgUserScrollUntil, called in setZoom), #main scroll listener puts back scrollLeft changes not made by the user while editing (caret kept 40 px in view: .ML__caret / input.code estimate), hidden #cgScrollFloor spacer keeps scrollWidth (reset on pointerdown/wheel when not editing); user scrolling = pointer held, wheel 400 ms, touch 800 ms, arrows/Home/End/PgUp/PgDn outside fields; test_scrolljump.py (fails on 1.6.60). runall.sh no longer runs test_palette.py (too slow inside its 10 min; run it alone); test_typeset and test_palette expect □.

**1.6.62 (24 Nov 2026, first GitHub release): server folder (WebDAV).** For a friend's Docker setup (nginx:alpine serving CalcGineer at / and ./data at /dav/ with dav_methods PUT DELETE MKCOL COPY MOVE + autoindex; nginx has no PROPFIND). app.html (block "Server folder (WebDAV)" just before the btnOpen click handler): var SRV {root, state off|checking|ok|none, why}; srvAllowed() (http(s), not EXAM, not cgNative, not hosted), srvWanted() (+ prefs.server !== false), srvOn(); srvRootUrl() = prefs.serverUrl or 'dav/' resolved against location; srvList(dir) = PROPFIND Depth 1 (207 parsed) else GET → nginx autoindex JSON or HTML (must contain <title>Index of, else 'nolist': nginx's try_files gives CalcGineer itself for an unknown address); srvStamp (HEAD: ETag else Last-Modified, 'gone' on 404); srvHandle(path) = a file-handle look-alike {kind:'dav', name, path, stamp, getFile, createWritable (PUT)} so saveSheet's known-handle path and the open-file change handler (openingHandle) work unchanged; srvMark keeps the path in docs.list[i].dav (fileHandles.set/delete wrapper), srvRestoreHandles() puts handles back after start; srvSaveTo(h, blob): stamp changed → askSrvConflict (#dlgSrvConflict: Replace / Save as a new file / Cancel); serverDialog('open'|'save', {blob, name, dir}) (#dlgServer: #srvPath crumbs, #srvList .srv-it dir/file, #srvNewDir → MKCOL, #srvName, #srvErr, #srvLocal 'this computer instead', prefs.serverDir = last folder; a name already there needs a second Save click; writing happens inside the dialog so errors show there); srvCheck() after __cgStarted. saveSheet(asNew, where): where 'local' skips the server (Save menu item [data-save="local"], shown only with srvOn); Open: server dialog unless Shift-click; Ctrl+O clicks btnOpen when srvOn. Settings section #setSrvSec (hidden unless srvAllowed): #setSrvOn, #setSrvUrl, #setSrvCheck, #setSrvState. Hook window.__cgServer(). help.html #save: paragraph "On a server". test_server.py (in runall.sh) starts its own nginx (apt install nginx; skipped without it) on the machine's own non-localhost IP, with the Docker config, plus one without dav. Friend's package: calcgineer-docker-v1.tar.gz had data/ subfolders with mode 700 (nginx got 403) and nginx's default 1 MB body limit (413 for sheets with pictures). Given back as calcgineer-docker-v2.tar.gz: app/index.html = this build, nginx.conf client_max_body_size 100m, 40-data-perms.sh copied to /docker-entrypoint.d/ (chmod -R a+rwX /data at every start), README section, LASMIG.txt (Swedish quick guide). Its Dockerfile could not be built here (no Docker Hub); the nginx config was checked with the system nginx. App: a 413 says to raise client_max_body_size.

**GitHub (24 Nov 2026):** the project is a git repository (to be pushed to GitHub, bibbi88/CalcGineer; .gitignore keeps out .deps, test-out, installers; dist/ keeps only calcgineer.html, the .cgmod modules and the two library .json). `.github/workflows/release.yml` builds on a tag v<version> (must equal electron/package.json) or by hand (workflow_dispatch, no release): job web (ci/install-deps.sh, build.py, node test_engine.js, test.py), windows (windows-latest, electron-builder --win nsis portable, portable renamed "CalcGineer x.y.z Portable.exe"), linux (electron-builder --linux dir, ci/flatpak-bundle.sh = the hand-made bundle from flatpak/bundle-skeleton with the current metainfo), release (CalcGineer-x.y.z.zip as in the package list above, notes = that version's part of CHANGELOG.txt, gh release create). The Linux side was run here from a fresh clone (build identical apart from the date, tests, linux-unpacked, 88 MB Flatpak, zip and notes); the Windows job could not be run here. So on a version bump: also commit, tag, push the tag; the installers no longer need to be built in the chat. Auto-update (electron-updater 6.8.11, a dependency in electron/package.json; build.publish = github bibbi88/CalcGineer; artifact names without spaces: CalcGineer-Setup-${version}.exe, CalcGineer-${version}-Portable.exe, CalcGineer-${version}-x86_64.AppImage): main.js block 'Updates from GitHub Releases': SELF_UPDATE = packaged and (Windows not portable, or Linux with APPIMAGE) → autoUpdater (autoDownload, install on quit, dialog Restart and update / Later → quitAndInstall); portable (PORTABLE_EXECUTABLE_DIR) and Flatpak (FLATPAK_ID) → checkReleaseOnly: GitHub API releases/latest, newer() compare, dialog Open the download page / Not now / Skip this version (prefs.json skipVersion). First check 20 s after start, then every 6 h; prefs.json autoUpdate false turns it off (Help → Check for updates automatically); Help → Check for updates… (or Restart and install x.y.z once downloaded). The releases must stay public (no token in the app). Release assets include latest.yml, latest-linux.yml and the .blockmap files. Tested here: an old AppImage built with a generic provider fetched, downloaded and verified a newer one from a local server.

**Published artifact (older rounds; not used lately, only if the user asks):**
https://claude.ai/artifact/5VPU469UQcNge5zVZ1cjNp
Publish with the Artifact tool: `file_path` = the built HTML, `url` = the link above. Read it first (`action: read`) if the tool asks.

## Files

| File | What it is |
|---|---|
| `src/app.html` | The app: HTML, CSS and all UI code (~500 KB). **Don't read it whole**; use `grep -n` to find a function and read only that part. |
| `src/engine.js` | Calculation engine on top of math.js: parsing `:=`, `=`, `?=`, `==`, units, mismatch messages, `integral`, °C handling, typesetting to KaTeX. |
| `src/library.json` | Built-in formula library (73 formulas, incl. "Pneumatik 2026"). |
| `src/coolprop-glue.js`, `src/coolprop.wasm.b64` | CoolProp (fluid properties), MIT. Never edit; never read (5.8 MB). |
| `build.py` | Puts `src/` together into `dist/calcgineer.html`: each `/*@file@*/` marker in app.html is replaced by that file. |
| `test.py` | Smoke test: loads the build in Chromium, checks for errors and a few results. Run after every change. |
| `src/typeset.js` | The typeset editor's converter: CalcGineer text ⇄ LaTeX for MathLive (`CGTex.toLatex`, `CGTex.fromLatex`). Built into the engine's script tag (so exam files and copies have it). |
| `src/licenses.json` | About & licences: the third-party licence texts, made by `python3 licenses.py` from `.deps/node_modules`. |
| `src/graphfont.json` | DejaVu Sans Condensed regular + bold, subset (Latin, Greek, super/subscripts, arrows, math), base64 TTF for graph PDFs. Made by `python3 tools_mkfont.py` (needs fonttools and the system DejaVu fonts). Never read it. |
| `src/help.html` | The help pages (the user's own help file). Built in as the string HELP_HTML (build.py `/*@json:help.html@*/`). Each `<article id>` is a topic; `data-cg` lists what opens it. |
| `examples/` | A converted worksheet tools sheet (`.cgcl`) to open with Open. |

Build and test: `python3 build.py && python3 test.py && python3 test_typeset.py && python3 test_keys.py && python3 test_layouts.py && python3 test_robust.py && python3 test_export.py && python3 test_text.py && python3 test_offline.py && python3 test_moves.py && python3 test_storage.py && node test_engine.js` (and `python3 test_palette.py`, a few minutes: every palette button in both editors). Run each suite in its own command (a single shell call is limited to 10 minutes).

Setup in a new workspace (build.py and the tests need the libraries in `.deps`, which isn't in the project zip): `mkdir -p .deps && cd .deps && echo '{"name":"deps","private":true}' > package.json && npm install mathjs@13.2.0 katex@0.16.11 jspdf@2.5.1 mathlive@0.109.2 @fontsource-variable/archivo @fontsource/jetbrains-mono ../deps-src/xlsx-0.20.3.tgz` (`npm init` fails on the folder name .deps). SheetJS 0.20.3 is not on npm: its package is kept in `deps-src/` (build.py checks for 0.20.3). Playwright with Chromium (`pip install playwright --break-system-packages && playwright install chromium`) for the tests; installers: see "Installers" (electron-builder in ~/ebuild, flatpak bundle from ~/fpk).

At runtime nothing is fetched: math.js, KaTeX, MathLive (+ its fonts), jsPDF, SheetJS, the fonts and the help are all inside the HTML file.

## Finding things in app.html (grep these)

- Sheet & regions: `function evaluate(`, `function makeEl(`, `function place(`, `function addRegion(`, `function removeRegions(`
- Editing a formula: `function startEdit(`, `function onEditKey(`, `function growSelection(` (Shift+Space), `function showUsug(` (suggestions)
- Inspector: `function refreshInspector(`, `function renderGraphInspector(`, `function renderAreaInspector(`, `function renderSketchInspector(`
- Graphs: `function computePlot(`, `function drawPlot(`, `function readableUnit(`
- Pages & areas: `function enforcePages(`, `function unpushPages(`, `function fitArea(`, `function collapseArea(`
- Tabs/documents: `function initDocs(`, `function switchDoc(`, `function renderTabs(`
- Sketches: `function renderSketches(`, `function finishCurve(` (bent arrow), `setSkSel(` / `skSelIds` (multi-selection), `skAuto` (sketch tools opened by clicking a sketch outside sketching), `pasteSketches(` / `skCopy(` (clipboard), `afterDraw(` (back to Select)
- Files: `async function saveSheet(`, `async function exportPdf(`, `function buildPrint(`, `async function offerDownload(`
- Exam files: `function buildExamHtml(`, `EXAM`
- Solve blocks (app side): `function insertSolveBlock(` (template in an area, from the inspector's Solve block button)
- Other: `FN_HELP` (function help cards), `GREEK_OF` / `openGreek(` (Greek picker), `openMenu(` (right-click menus), `autoPalette(` (sheet colours), `function record(` (undo)

Engine (engine.js): `evaluateSheet` (also tracks solve blocks: a `Given` line, then `==` lines are collected as constraints until a `find(` line), `solveLine` / `solveSystem` (Levenberg–Marquardt, unit-aware, scaled by guesses), `evaluateLine`, `evaluateLine`, `noteLine` (math in notes), `eqTex` (`==`), `tidyUnit` (bar·mm² → N), `absTemp`, `integral`, `mismatchInfo`.

## Conventions the user has chosen

- Numbers: toolbar "Numbers" select = significant digits (`state.sig`) or fixed decimals (`state.dec`, null when off; trailing zeros dropped). Engine: `setDecimals`, `fmtDec`.
- Library formulas insert with `=`; `?=` only when “Show the numbers put in” is ticked (`state.insertSubst`; `resultLine(f, subst)`, never for PropsSI). The insert dialog offers, per input, quantities on the sheet with a matching unit (`fitsUnit`), and renames them in the formula (`withNames`).
- A second definition of a name is tagged “defined again” (`r.redef` from `evaluateSheet`; Settings `state.warnRedef`).
- Inserting (library, Break out): at the crosshair, else right below the selected/edited region, else at the end; `makeRoomFor(ids)` pushes what's below down if it would overlap.
- Dot over a name: `mdot`, `m_dot`, `mdot_in`; typed ṁ is converted by `normalizeTypography`; palette button ẋ.
- Sketch links: dashed `.sk-link` from a far-away sketch to its region while sketching (right-click → Detach); `askAttach(` after a move (Settings `state.skAsk`); `attachSketch(s, r|null)`, `regionLabel(r)`.
- Documents list/tabs also with one document open: Settings `state.docsAlways` (default on).
- Sketches not attached to a region move with rows (Enter/Backspace at the crosshair, make-room, areas, page pushes): `shiftFreeSketches(from, d, pp)` / `unpushSketches()`; their page push is `s.pp`.
- Empty rows and page pushes: `renderRowHints()` draws a bracket in the left paper margin (`.empty-rows`, a tick per row and a count) for the empty rows around the crosshair and dashed ghosts (from `pushLog`, filled in `enforcePages`) where something was moved to the next page, with the overflow past the page end hatched (`.push-over`), a `page ends here` line, and a faint frame round the whole page when it's 4+ rows short (`.page-mark`); clicking a ghost runs `pullBack(p)`, which removes empty rows above it on the same page (nearest first, keeping one row of spacing).
- Insert palette tab “Solve & ranges” (`drawSolvePalette`, buttons via `palButton`): range/linspace/sum/mean/max/min, `==`, `, solve, x`, find(), and Insert a solve block (`__solveblock` → `insertSolveBlock(pos)` below the formula).
- Units palette (inspector Insert → Units): grouped by quantity with a search (`drawUnitPalette`); search words per group are the third element of `UNIT_GROUPS`.
- Vectors/matrices: math.js syntax `[1, 2, 3]`, `[2, 1; 1, 3]`, `A[1, 2]`, `A'`. Only ranges flagged `_range` (from range/linspace or a formula using one; `isIter`) are worked out per value; typed vectors stay vectors. Unit-aware `dot`, `norm`, `lsolve` overrides in engine.js. Palette tab “Matrices”.
- Ranges: `x := 0, 0.5 .. 10`, `n := 1 .. 5`, `range(a, b, step)`, `linspace(a, b, n)` (engine: `rangeSyntax`, `RANGE_FNS`, `evalNode` works formulas out per value; `AGG` functions like sum/max take the whole range; `rangeTex` / `shortTex` display).
- `ln(x)` is the natural log (log(x) still works); rearranging produces ln.
- Inline solve: `name := a == b, solve, x [= unit]` (`solveKeyword` in engine.js): symbolic via `rearrangeEq`, numeric fallback (`solveSystem`) when x has a value above.
- Break out works on `name := expr` and on `a == b` (`rearrangeEq` in engine.js), also when inputs aren't defined yet.

- Version under the logo is the build date (yymmdd), filled in by build.py from `__BUILD__`.
- Enter while typing a region finishes it and puts the crosshair below; it does not create a new region. The crosshair has no + Row / − Row buttons (Enter/Backspace do that).

- worksheet tools behaviour wherever sensible: `:=` defines, `=` shows a result, `?=` shows the numbers put in, `==` is the bold "=" (typeset only, Ctrl and +), Ctrl+G Greek, Shift+Space selection grows from the side the cursor is on, `rev` = 2π rad, `g` = gravity (grams are `gm`), Ω for resistance.
- White sheet by default; documents listed in the Inspector by default (tab bar is a setting).
- Help texts and tips in plain English; every feature reachable without the Inspector where possible.
- Currencies EUR USD GBP SEK NOK DKK CHF JPY CNY PLN (`CURRENCIES` in engine.js, each its own dimension; € £ typed are converted; shown as € $ £). Dimension lists can differ in length, so compare with `sameDims`.
- Repeated units merge: cm·cm → cm² (`mergeUnits`, applied to results and displayed values).
- A unit name right after a number is the unit even if a variable has that name (`forcedUnits` in engine.js: number then units joined by `/` or a space; explicit `*` goes back to variables); the editor follows it in `unitAfterNumber` (app.html).
- Exams can be made with no formulas (Select… with nothing ticked → “Create exam file without formulas…”); such an exam hides the library (`.app.no-lib`) unless importing is allowed, and shows the exam name in the toolbar pill.
- Exam files never open sheet files (no Open button, no Ctrl+O, dropped files ignored); pictures from files only with the exam option “Pictures from files” (`EXAM.allowImages`); formula files only with “Importing other formula files” (`EXAM.allowImport`).
- Exam files: "Include CoolProp" checkbox is preset from the selected formulas, asked every time.
- Keep the user's existing sheets working: new fields must have defaults when older files are opened.

## Workflow that worked

1. Find the code with grep, read only that part, change it with small exact replacements.
2. `python3 build.py && python3 test.py`, and for UI changes a short Playwright script with a screenshot to look at.
3. Publish to the link above, and send `dist/calcgineer.html` to the user as a file when they want to test locally.

## Ideas not done yet

- Solve blocks: solving inside functions (f(a) := find(x) with a as a parameter).
- Typeset editor: Greek names turned into letters while typing (rho → ρ at once); units shown upright while typing (only $-forced units are).

- Arrows with each end attached to a different region (stretching between them).
- Curve families, marking the design point on a graph. (Decimal comma: not wanted.)

## Math in notes (v261009)
- engine noteLine: `{p: 6 bar}` defines (`:` → `:=` inside braces); a definition ending in `=`/`?=` shows its value (`{D: 50 mm =}`, `{F: p*A ?= N}`).
- Editor: typing `:` inside `{…}` of a note gives `:=`; bracket colouring in notes only applies inside `{…}` (noteMathOnly), prose brackets are plain text.
- test.py has a note line checking these.

## Line spacing (v261009)
- `snap()` rounds to HALF = GRID/2 = 10 px (GRID stays 20 for rows, nudges, empty-row logic).
- state.spacing: 'compact' | 'wide' | 'wider' (per document, DOC_KEYS, file `spacing`). Missing → 'wide' (legacy sheets/files); blankDoc() → 'compact'.
- linePitch(h, key): wide = old ceil((h+4)/20)*20; others max(20, ceil((h-10+gap)/10)*10), gap compact 2, wider 24. Used by Enter in onEditKey.
- Toolbar select #spacing → setSpacing(key, true) → respaceSheet(was): rows grouped by top (within 10 px); each next row gets new pitch + any extra blank space beyond the old pitch; doesn't cross area edges/page breaks; record() for undo.
- insertText(): while a region is edited on the sheet, palette/chip buttons (mousedown preventDefault keeps focus) insert at the sheet input's caret; lastField must be isConnected.

## Temperatures (v261009)
- Units DeltaC (=1 K, alias DeltadegC) and DeltaF (=5/9 K); TeX Δ°C / Δ°F; in the Temperature unit group.
- prepare() = absTempLiterals(prepare0()): a literal `n degC`/`n degF` (incl. −n) becomes absolute K, so 50 degC − 40 degC = 10 K. Definitions were already stored in K by absTemp().
- normalizeTypography: Δ°C→DeltaC, °C→degC, °F→degF, ΔC→DeltaC.

## Browser storage (v261009)
- prefs in localStorage 'calcgineer:prefs' {keepDocs}. NO_STORE = !EXAM && keepDocs === false: start empty, save() writes only settings (DOC_ONLY keys stripped), no docs/images saved; beforeunload warns if `unsaved` (set in record(), cleared on file Save).
- Settings "Kept in this browser": #setKeep, #setErase (click twice; reloads). STARTER only when nothing was saved (!hadSaved). Hidden in exams.
- (update) GRID is now `let`, set by applyGridSize() from state.spacing: GRIDS compact 15 / wide 20 / wider 25; CSS grid uses --g/--gM. snap() rounds to GRID. linePitch(h,key) = max(G, ceil((h-10+gap)/G)*G), gaps 2/14/24 (wide = old rule). respaceSheet(was) rebuilds row tops on the new grid (lines: new pitch + blank rows kept in grid units; areas/page breaks: gap scaled by grid ratio), maps free sketches, snaps x. Spacing is in the undo snapshot.

## Graph axes (v261009)
- G.adaptX(): editing a curve so it no longer uses the x variable but exactly one new undefined name makes that the x variable; a range with units (or of a sheet variable) becomes 0..10; x unit back to automatic.
- P._edited (set on curve edit, cleared in computePlot): a chosen y unit that no longer fits (or curves now plain numbers) resets to automatic instead of showing the "doesn't fit" note.
- askKept() at the end of init: if documents with regions are kept (not exam, not NO_STORE, storage readable) and prefs.askKept !== false, #dlgKept lists them (docs.savedAt time) and offers Open / Start empty (eraseKept(): clears docs+images, keeps settings, reloads). "Don't ask again" → prefs.askKept = false; Settings #setAskKept.
- (update 2) Four spacings: compact 15 / medium 18 / wide 20 / wider 25. Region vertical padding --pv = padFor(key) = max(1, floor((2G-28)/2)) so a plain line's box fills two squares, content centred. linePitch converts the measured height to key's padding and rounds (box-1) up to whole squares.
- (update 3) Text centred in a grid square: grid drawn half a square offset; alignGrid(el, y0) sets each paper's (or the endless sheet's) background-position from the canvas's real offset (it wasn't aligned before in paged mode). .eq nudged 2px, .note 1px so the formula's middle is at the box middle (top + GRID); crosshair at cross.y + GRID.
- Default header is empty everywhere, also for the first-run example sheet.

## Library editing (v261009)
- Built-in "Pneumatics" category removed from library.json (Pneumatik 2026 stays).
- openNewFormula(cat, lib): blank save dialog (top "+ New" removed at the user’s request; tips explain drag-and-drop instead); "+" on each category summary (hover); "+ New" / "Export" per loaded library in #customList.
- Save dialog #svLib: My formulas or a state.custom library; saving into a custom library replaces/pushes by id and removes it from its previous library when moved. Editing a loaded library's formula now edits it in place.
- inputSymbols: single-letter unit names (A, V, m…) count as inputs unless right after a number.
- Sketch fill (circle/rect): s.fill none|light|solid|hatch|cross; SVG patterns skH<color>/skHx<color> in the sketch layer defs; hit area covers the inside when filled; Fill select in the sketch inspector.
- Region background colour: toolbar #btnHl popover; stored as ns.hl (so text format ~{...}, files and exams keep it); place() sets class .hl and --hl.
- Percent: units percent (alias pct) / permille; applyTarget maps = % / ‰ for dimensionless values; postfix 15% (math.js isPercentage) typeset as 15 %. Ratio group in units palette.
- Colour menu #hlPop is moved to <body> and positioned fixed under the button (inside the toolbar it was covered by the sheet, so clicks missed it).
- Library push pin (#libPin, pinned = .on): body.lib-off makes the library an overlay on wide screens (same as ≤1180 px), shows the toolbar Library button; prefs.libOff remembers it.

## Ranges in words (v261009)
- rangeSyntax(expr) first tries rangeWords(): top-level "a to b step s" → rangeTo__(a,b,s), "a to b in n" → rangeIn__(a,b,n), "a to b" → rangeTo__(a,b) (step ±1 in a's unit). Rewritten before math.parse (math.js's own "to"/"in" unit conversion isn't used in CalcGineer).
- texOf(): rangeTo__/range/rangeIn__/linspace show "a … b, step s (n values)" or "a … b, n values (step s)", the derived part grey (#7d8580), worked out by evalNode.
- Palette "Solve & ranges" inserts the word forms; help, tips, insertRange updated; old range()/linspace()/a, b .. c still work. test.py checks both forms.
- Numbers: default 3 decimals (initial state and blankDoc). Per-region format ns.num ('s4', 'd2'): app passes ownFmt to eng.evaluateSheet(lines, sig, off, fmt), which sets DEC/sig for that line only. Inspector: .num-sel after the result unit ("Sheet (…)" = follow toolbar).
- Toolbar: Settings 'Show text in the toolbar' (prefs.tbIcons → body.tb-icons hides .lbl/.tlbl). Numbers options shortened to 'N sig' / 'N dec'.
- Toolbar (v261009): sheet menu ▾ (#btnView sliders icon showing '3 dec · 100 %'; #viewPop: numbers, spacing, zoom, grid, text; Tips button stays in the toolbar); Delete button hidden (Delete key / right-click). fitToolbar(): if the appbar overflows, add .tb-tight (lbl-opt labels hidden), then move btnBreak/Area/Graph/Image into the Insert ▾ menu (#btnInsMenu/#insPop). tbMenu(btn, pop) moves popovers to <body> (fixed) so the scrolling appbar can't clip them. Tests click #btnText via JS since it's in the menu.
- applyToSelection: ')' with a selection also wraps it in brackets (was: replaced the selection).

## Own formulas backup (v261010, trial — previous version kept in ../backup-before-own-formulas/)
- myLib.put stamps f.updated; prefs.formulasBackedUpAt; notBackedUp() → orange "⚠ N own formulas not backed up – back up…" (#myBackupRow) opening #backupPop (tbMenu, opens upward if needed).
- saveAppCopy(): buildAppCopyHtml() like the exam builder but BUILTIN_LIBRARY = libraryForCopy() (built-ins with your edits + My formulas; loaded libraries excluded), plus CoolProp; downloads calcgineer.html. allFormulas() skips My formulas whose id is already built in.
- Sheet files carry myFormulas; opening one runs restoreFormulasFrom() (adds missing ones, keepTime). Saving a sheet / exporting / saving a copy marks backed up.
- Start-up safety: sanitizeDoc() repairs stored state/docs (regions array of objects, header/page/sketches/plots/areas shapes) before use; window 'error' before window.__cgStarted shows #cgRecover ("Try again" / "Start fresh": downloads kept data as JSON, clears doc keys but keeps My formulas + prefs). applySheetColors: custom bg that is black/invalid → white (black only came from a failed colour reading).
- Title block: Project/Subject are auto-growing textareas (.tb-wrap, fitTitle/fitTitles; Enter finishes; 3+ lines get 14px); print/PDF clone maps input+textarea to .tb-val (wraps).

## Friend's improvements merged (v261016 — previous version kept in ../backup-before-friend-merge/)
- engine.js is now the friend's engine (from calcgineer_2026_10_11.html) with ours re-applied on top: percent/permille units and `= %`/`= ‰`, ranges in words (rangeWords/rangeTo__/rangeIn__), per-region number format in evaluateSheet, and `pctChange` (a ± p% → a·(1 ± p/100), so 120 N − 10% = 108 N).
- From the friend: odesolve after Given (Dormand–Prince, systems too), symbolic ODE `y(t) := [eq; y(0) == …], solve, y`, derivatives f′(x) (Ctrl+F7 or '), indexing A[i, j] from 0 with ORIGIN, transpose Aᵀ (Ctrl+1), |A| |v| |x|, better lsolve/dot/cross/norm, Greek handled in the engine, hidden constants φ/τ/E, own functions typeset with subscripts.
- Unit continuation after `*`: `0.5 N*s/m` stays units, but `10 m/s * h` uses a defined variable h and gets a "? h is a variable here" tag (uvTag, .uv-tag CSS). The built-in g (2 kg * g) is not flagged unless the sheet defines its own g (builtinG in forcedUnits).
- app.html: palette entries (f′(x), %, A[i, j], Aᵀ, transpose(), Differential equations group with insertOdeBlock), inspector multi-name for odesolve, Ratio unit group for dimensionless results, tips for odesolve and symbolic solve, help sections (Differential equations, Derivatives, vectors/indexing, unit-or-variable).
- Not taken from the friend (his file was based on our older version): Pneumatics, radio-button settings, old toolbar, range() help, no fills/colour/backup.
- test.py covers f′(2), M[0, 1], |M|, odesolve, and the uv tag.

## Notes wrap, line breaks, width; copying a result (v261019)
- Notes (.note) wrap at the right page margin: max-width = noteAvail(reg) (areaSpan right edge − reg.x − 18 px padding/border). The inline editor input gets the same max-width and scrolls.
- Shift+Enter in a note (inline editor and inspector field) inserts ↵; renderResult turns ↵ into <br> (noteBr). The text stays one line, so file/text formats are unchanged. Library naming replaces ↵ with a space.
- Width: drag the .nw-handle at a note's right edge (drag mode 'noteW', right edge snaps to grid) → reg.ns.w (px). Double-click the handle (own timing, pointer events have no click count) or ↔ in the inspector note tools resets it.
- Copy result: a single click on .res picks it (pickResult, .region.res-picked); the copy handler then puts resultText(id) (MathML → plain text via mathText: msup → ^, mtable → [a; b]) on the clipboard. Right-click menu has "Copy result". Any other selection change clears the pick.

## Empty built-in library (v261019)
- src/library.json now has no formulas; the former 63 are in examples/example-library.json (load with Import…).
- The library shows an empty-state message (drag a formula onto it, or Import…). "Save CalcGineer with my formulas" still builds BUILTIN_LIBRARY from your own formulas.
- allFormulas: your edits of formerly built-in formulas (myLib entries with `replaces`) still show as your own formulas when the original isn't built in any more.
- Typing a note: mountEditor() uses a <textarea class="code note-ed"> for notes (an <input> for math) and swaps live when the leading " is typed or deleted. The textarea wraps at the note's width (ns.w or the margin) and grows in height; greekify maps real newlines ↔ ↵ (both one character, so caret positions match), and the hl overlay uses pre-wrap. ↑/↓ move between rows first, then to the region above/below. The inspector's Note text is a wrapping textarea too. Selectors use 'input.code, textarea.code'.
- Dragging a note's width while typing resizes the typing box too (textarea._fit reads ns.w; refit in the noteW drag and in the note render); focus stays in the box.

## Time units (v261019)
- math.js already had s, ms, min, h, day, week, month (1/12 year), year and hour/minute/second spellings; added wk and yr. The Time unit group lists day, week, month, year too.
- Everyday times: timeSums() in normEval turns "1 h 30 min" (time units, largest first) into timesum__(1 h, 30 min), which adds them and typesets as typed.
- "= h min" (any 2+ time units, e.g. day h min, h min s) shows a time split up: applyTarget returns { split, secs, neg }, valueTex rounds the last part and carries (59.9996 min → 1 h 0 min). Not d (too common as a variable).

## Text button and notes typed as they look (v261020)
- Toolbar "Text" (#btnNote, before Sketch): a new note at the crosshair, else below the selection, else below everything (startRegionAtCross('"')).
- mountEditor → mountMathEditor (hl-wrapped <input>) or mountNoteEditor: a plain <textarea class="code note-ed"> without the hl overlay, copying the rendered .note's computed font (family, size, weight, style, stretch, line-height, colour) and width, so typing looks like the result. The leading " (prefix) is hidden: ta.value = prefix + visible text (↵ for line breaks), ta._raw() = visible text. The rendered copy is hidden while typing (.note-wys) unless the note has {math}, then it shows below as a preview. Backspace in an empty note turns it back into an empty formula. Tip while typing a note is note-specific.
- tightenNote(p): a wrapped note without a set width is narrowed to its longest row (Range.getClientRects), so no empty space is left before the box's right edge; the typing box follows.
- The typing box width comes from the note's text width (noteTextWidth, Range rects), not the note's box, which takes the typing box's width (that fed back and grew on every key).

## One editable formula library (v261020 — previous version in ../backup-before-library-rework/)
- src/library.json has the 63 formulas back, plus "categories" (their order).
- All formulas are treated alike: `lib` = { formulas, cats, base, pending, changedAt } in localStorage 'calcgineer:library' (or the account doc profile/library/main when window.claude db is available). Seeded from BUILTIN_LIBRARY; the old 'formulapad:myformulas' entries (own, edits via replaces, removals via hidden) are merged once (mergeOldFormulas). state.custom libraries and hiding are gone (merged/ignored); exams still use EXAM.formulas and, if allowed, state.custom.
- Operations: deleteFormulas, moveFormula(id, cat, beforeId), stepFormula (↑/↓, crosses into neighbour categories), duplicateFormula, addCategory/renameCategory/deleteCategory/moveCategory; snapshotUndo + libMsg(…, true) gives an Undo link. HTML5 drag inside #libList (application/x-cg-formula / x-cg-cat), formula detail has Edit ↑ ↓ category-select Delete, right-click menus on formulas and categories, ⋯ on categories, + New category.
- Backup: lib.pending counts changes; Export… (and the orange line) opens backupPop: Save CalcGineer with this library (BUILTIN_LIBRARY incl. categories; sets lib.base to its hash) or Export the library (.json). Sheets carry formulasNotBuiltIn() as myFormulas; restoreFormulasFrom adds missing ones.
- base = hash of the file's built-in library the browser copy was last matched with. If a file brings a different library and the browser one has changes, askLibConflict (after start-up dialogs) offers keep / use the file's (with Undo) / combine.
- Edit mode (v261020): the library can only be changed after Edit (top of the library; Done ends it, not remembered). libEdit gates editable UI, in-library drag, Delete key and the full right-click menu (normal mode: Insert + Edit the library…). Dragging onto the sheet and saving a sheet formula to the library still work.
- Fix: the first move to one library re-applied old 'removed' marks (hidden overrides) from the account/browser, which could empty the library. Old removals are no longer carried over, and restoreMissingBuiltins() (once, flag fix1) puts missing built-in formulas back at their places.
- Library history (v261020): libHist undo/redo stacks (100 steps) of library snapshots; ↶ ↷ in the edit bar, Ctrl+Z / Ctrl+Y while the focus is in the library, Undo link after each change. ↑ ↓ moved from the formula details to the right of each formula row and category heading (edit mode, on hover).
- ↑ ↓ are always visible in edit mode (rows and category headings); long names are cut with … in edit mode.
- Sheet files are saved as <name>.cgcl (still JSON inside). Open accepts .cgcl and the older .calcgineer.json / .json; a .cgcl dropped on the sheet opens it.
- Saving a sheet asks for the file name (dlgSaveAs, Enter saves). Suggested: state.fileName (set when you choose your own name or open a file) > project > subject > 'sheet'; safeName keeps å ä ö, capitals and spaces, removing only characters files can't have. PDF export uses the same name.

## Help (v261023)
- The old help dialog is gone; src/help.html (the user's file, which they maintain) is built in (script#cgHelp, HELP_HTML, +0.5 MB) and copied into saved copies and exam files.
- Shown over the inspector (#helpPane, iframe srcdoc with an injected style/script: compact header, outside links in a tab, F1/Esc go to the app, "Download example" becomes "Open the example in CalcGineer" via window.__cgOpenExample). The inspector widens to about 560 px while it's open. "Open in new tab" opens a blob URL at #topic.
- F1 (anywhere, also inside the help) and right-click → Help on this topic: helpContext() gives data-cg words, most specific first (function at the cursor, error/@mismatch, function names, @range @matrix @prime @equation @percent @temperature @currency @time @fndef @unit-target @rounding, then @formula/@variable/@result; @note/@note-math, @graph @image @area @pagebreak @sketch @selection @crosshair, @library/@library-edit/@library-formula, @settings @exam @sheet-text). helpTopicFor() picks the first article whose data-cg has one; none → the help's start page. helpGo() calls the help's topic(id, false) so the keyboard stays where you were typing.
- Help fixes: in the srcdoc frame, #links resolve to CalcGineer's own address, so an early injected script keeps #links inside the help and makes pushState/replaceState harmless (search, categories); the frame is sandboxed (no top navigation) and anything that isn't about:srcdoc gets replaced by the help again.

## Saving, micro prefix, panel grips (v261023)
- Save: Chrome/Edge (file://, not hosted) get the browser's own save dialog (showSaveFilePicker) suggesting "<tab name>.cgcl"; elsewhere the small name dialog + download. After saving, the tab and state.fileName take the chosen name. fileBase(): tab name > state.fileName > project > subject > 'sheet' (PDF too).
- Engine microUnits(): μ (Greek) or µ (micro sign) right before a unit (m, A, s, g, L, F, H, V, W, N, J, C, T, K, S, Ω, mol, Pa, Hz, bar, rad, Ohm, Wb) becomes the u prefix, in formulas and after =. μ as a variable still works.
- The library and inspector edges show a small grip; dragging them resized the panels already (double-click resets).
- More units: Ohm with prefixes (kOhm, MOhm, shown as kΩ), Nm/kNm (torque), cal/kcal (4.184 J), pascal with long prefixes (megapascal). All other SI prefixes (n, m, k, M, G …) already worked in math.js; μ/µ is handled by microUnits.

## CoolProp as a separate module (v261023)
- build.py now writes dist/calcgineer.html (about 1.4 MB, no CoolProp) and dist/calcgineer-coolprop.cgmod (about 5.8 MB): JSON { app, module: "coolprop", version, about, glue (src/coolprop-glue.js), wasm (src/coolprop.wasm.b64) }.
- The app keeps a loaded module in IndexedDB ('calcgineer' db, 'modules' store, key 'coolprop'). startCoolProp(): embedded script#cgGlue + #cpwasm first (exam files), else the stored module (glue injected as an inline module script), else cpState 'missing' → the formula's error says how to load it and dlgCoolProp asks once per session.
- Loading: Settings → CoolProp → Load the CoolProp file… (or the dialog). Remove it from this browser there too.
- Exam files with "Include CoolProp" embed the loaded module (about 7 MB); without a loaded module the teacher is asked to load it first.

## Installable version / PWA (v261025)
- build.py also makes dist/pwa/ (index.html = the app + <meta name="cg-pwa">, manifest link, icons; manifest.webmanifest with file_handlers for .cgcl; sw.js offline worker, cache name per build; the CoolProp module; README.txt with local test + GitHub Pages steps). Sources in kit/pwa/. dist/calcgineer-pwa.zip is that folder zipped.
- App side (only when served over http(s), not inside claude.ai): registers sw.js; fetches calcgineer-coolprop.cgmod next to it automatically; Open uses showOpenFilePicker and remembers the file handle per document (fileHandles), Save writes back to it (Ctrl+Shift+S / Shift+click Save = Save as); launchQueue opens double-clicked .cgcl files.
- Checked with Chromium on localhost: no installability errors, worker registered, CoolProp loaded from the server. Offline start could not be checked here (the test sandbox blocks the CDN for the worker).

## Desktop program / Electron (v261025)
- Sources in kit/electron/ (package.json with electron 38.8.4 + electron-builder 26.0.12 and its build config incl. .cgcl file association; main.js; preload.js; build/icon.png; README.txt). build.py makes dist/electron/ = that + app/ (index.html with math.js, KaTeX and jsPDF vendored from .deps into app/vendor so it works offline, plus the CoolProp module). dist/calcgineer-electron.zip is that folder.
- main.js serves app/ as app://calcgineer/ (privileged scheme: fixed origin so storage is kept; the page fetches the CoolProp module itself), single instance, .cgcl from argv / second-instance / macOS open-file → 'open-file' IPC, will-prevent-unload asks, window.open → own window (help in a new tab) or the system browser for http links, menu items click the toolbar buttons.
- preload exposes window.cgNative (openDialog, saveDialog, readFile, writeFile — only for paths the user picked or opened — and onOpenFile). The app turns these into showOpenFilePicker/showSaveFilePicker-style handles, so Open/Save/Ctrl+S save-back use the same code as in Chrome.
- Checked on Linux (xvfb): loads offline libraries, opens a .cgcl given on the command line, CoolProp works, Ctrl+S writes back to the file. Installers are built by the user (npm run dist:win on Windows).

## Flatpak (v261025)
- kit/flatpak/: manifest io.github.calcgineer.CalcGineer.yml (org.electronjs.Electron2.BaseApp 24.08, no network, Wayland/X11, documents + downloads + portals), launcher calcgineer.sh (zypak-wrapper, --ozone-platform-hint=auto), .desktop (Exec with @@ %F @@ for file forwarding), metainfo, MIME type application/x-calcgineer-sheet for *.cgcl, icon, README. The app itself is calcgineer-linux-x64.tar.gz = electron-builder's release/linux-unpacked as calcgineer/ (not kept in the project zip; rebuild with npm run dist:linux).
- electron/package.json: linux targets AppImage + rpm (dist:linux = AppImage, dist:rpm, dist:linux-all), executableName calcgineer, mimeType on the file association, publish: null, homepage/author placeholders.
- Manifest, desktop file and metainfo validated here; the Flatpak itself couldn't be built in this sandbox (Flathub not reachable). The user builds it with org.flatpak.Builder.

## Calculus operators (v261025)
- Engine: integral(formula, x, a, b) next to integral(f, a, b) (integralRaw, rawArgs); diff(formula, x[, n]) at the sheet's value of x (derivAt: symbolic, else numeric); Sum/Prod(formula, i, a, b); root(formula, x) (secant from the guess) and root(formula, x, a, b) (bracketed); linterp(vx, vy, x). The bound variable (args[1]) is a parameter in prepare/exprTex/substTex (boundVars), so t, s, h … aren't taken as units there. TeX: ∫ₐᵇ … dx, d/dx, dⁿ/dxⁿ, Σ, Π.
- Inspector: new "Calculus" palette tab (∫ formula, ∫ function, d/dx, d²/dx², f′(x), Σ, Π, root, root(a, b), linterp, sum, mean); ∫, d/dx, Σ also under Operators. FN_HELP tips, autocomplete entries; help topics: derivatives += diff, functions += Sum Prod root linterp. test.py checks integral/diff/Sum and a work integral in J.

## Data from files (v261025)
- Toolbar "Data" (also right-click on the sheet, or drop a .csv/.xlsx on it) opens dlgData: CSV/TSV (delimiter and decimal comma detected) or Excel via SheetJS (xlsx 0.18.5, loaded from the CDN when needed; vendored in the Electron build). Header row → names, "p [bar]" / "p (bar)" / "p / bar" or a units row → units; names and units editable; a vector per column or one matrix. Excel: the sheet with the most numbers is chosen first.
- A data region: reg.table = { name, mode, cols: [{name, unit}], rows, source }, rendered as a scrollable table. evaluate() puts lines like p := tbl__("<region id>", j) before it (tableLines; engine setTable/tbl__ build the vectors/matrix with units once). Saved in sheets (table), "!data {json}" in the text view, exam files; inspector panel (what it defines, Names/units…, Export as CSV); double-click or right-click → the dialog. Help: matrices topic has @data.
- Electron version 1.1.0; AppImage rebuilt.

## Long data imports (v1.1.1)
- Inserting or changing a data table now calls makeRoomFor([id]) after evaluate(), so regions below the table move down instead of hiding behind it.
- engine.valueTex: vectors over 30 rows / matrices over 12 columns show first rows, ⋮ (⋯, ⋱) and the last ones, plus "(n values)" or "(r×c)". Before, `t =` on an 800-row column built an 800-row bmatrix that KaTeX failed on.
- engine.shortTex (inspector chips, suggestions): vectors over 6 values show "first … last (n)"; big matrices show "matrix (r×c)".
- Electron version 1.1.1; AppImage rebuilt.

## Electron menu bar (v1.1.2)
- main.js: the menu bar is hidden by default (autoHideMenuBar; Alt shows it, shortcuts still work). View → "Always show menu bar" (checkbox) keeps it visible; remembered in userData/prefs.json (setMenuShown).

## Symbolic calculus, palette cleanup, tips, help (v1.2.0)
- engine.js: `integrate(f, x)` and `derivative(f, x[, n])` lines (SYMCALC_RE → symCalcLine). Forms: on their own (shows ∫ f dx → F + C), or `F(x) := integrate(f, x)` / `F := …` which defines F(x) via evaluateLine with the formula.
  - antiderivative(): rule table (linearity, powers, f(linear) for sin/cos/tan/exp/ln/sqrt/sinh/cosh/tanh/asin/acos/atan, by parts xⁿ·g and xᵏ·ln, multiplying out sums, 1/(x²+q) → atan, (q−x²)^−½ → asin, substitution u′/u and u′·uᵏ in logDeriv).
  - Every result is checked numerically (checkAntiderivative: central difference vs integrand at random points); otherwise "no formula found".
  - tidySigns() + shortest of raw/simplified for display; inlineFns() puts sheet functions in; ln ↔ log handled.
- Palette: removed duplicates (∫, d/dx, Σ in Operators; f′ in Functions; second A[i,j] and transpose() in Matrices). Calculus tab has ∫ … dx → and d/dx → buttons; FN_HELP has integrate and derivative.
- fn-tip (function card) never covers the formula being edited: avoids the edited region's whole box, then above/beside.
- Tip bar: keepEditClearOfTips() scrolls the edited formula up from under the sticky tip bar. New line tips (integrate, derivative, integral, diff, Sum/Prod, root, linterp, PropsSI), data table and page-break tips, rotating GENERAL_TIPS when nothing is selected. Inspector "Tips" section rewritten.
- helpContext: dlgData → @data, dlgCoolProp → PropsSI.
- help.html (manual 1.1): new topics data-import, help (F1), desktop-app; derivatives rewritten (values, symbolic, Sum/Prod/root, new example); coolprop module, save name/Save as, unit prefixes, library width, toolbar buttons. topics/coverage/examples JSON and nav counts updated (63 topics). The update script is not part of the kit; edit help.html directly.
- test.py checks F_y := integrate(...) and derivative(...).
- Electron 1.2.0.
- 1.2.1: Calculus tab has one definite-integral button (∫ₐᵇ dx → integral(|, x, , ); integral(f, a, b) in its text) and one d/dx (diff; diff(…, x, 2) in its text, no separate d²/dx²). Order: ∫ₐᵇ dx, ∫ dx →, d/dx, d/dx →, f′(x).
- 1.2.2: FN_HELP.prime: help card for f′(x) — on the palette button (ins starting with ′), while typing inside f′( … ) / f'( … ) (fnAtCaret), and on a typeset prime while editing (fnAtMath).

## Windows build (from Linux)
- `npx electron-builder --win nsis portable --x64` in the electron folder gives `CalcGineer Setup <v>.exe` (installer: per user, choose folder) and `CalcGineer <v>.exe` (portable, runs without installing). Not code-signed: SmartScreen warns "unknown publisher" the first time.
- On Linux this needs Wine with 32-bit support (rcedit-ia32 and the NSIS stub are 32-bit): on Ubuntu `dpkg --add-architecture i386 && apt-get update && apt-get install wine wine64 wine32:i386`, then `wine wineboot --init`. On Fedora: `sudo dnf install wine` (in a toolbox on Kinoite).
- Simpler alternative: build on Windows itself, or with a GitHub Actions windows-latest runner (`npm ci && npx electron-builder --win`).
- 1.2.3: Help opens in its own tab by default (openHelpTab: blob URL of HELP_HTML, window name 'calcgineer-help' so F1 again reuses that tab; Electron reuses the child window the same way). Settings → "Open the help in a new tab" (prefs.helpInPane = true keeps it in the inspector); exam copies and blocked popups fall back to the inspector. The pane's Topics button stays in the pane.
- Operators tab starts with := = ?= == (class op-def). On the sheet they're inserted with spaces; in the inspector's expression box := focuses the Name box and = / ?= set the show list.
- Also in 1.2.3: the Math/Note switch sits small beside the inspector title (#inKind, shown only while .eq-name is in the inspector) instead of its own "Kind" section. Solve & ranges: group notes are now hover text on the headings; groups Ranges / Solve (, solve, x · Solve block · find()) / Differential equations (odesolve()); the "Insert an example" ODE button and the second == are gone (insertOdeBlock is unused now).
- 1.2.4: algebraic results can be picked and copied. Engine: solveKeyword, symCalcLine and odeSymbolicLine return headTex / resTex / resText (plainFormula(): math.js text, ln, x^2). App: symResHtml() renders the result as `.res.res-sym` with data-copy / data-tex; pickResult(id, resEl) remembers which .res (resPickedIdx, counted before evaluate re-renders); resultText(id, idx, asTex). Context menu: Copy formula / Copy formula as LaTeX / Copy value.
- 1.2.5: page centred between library and inspector (centerSheet(): margin-left from the wrap's width and the zoomed sheet width, ResizeObserver on wrap and sheet; reset in print and PDF clone CSS).
  Electron: fonts bundled (build.py copies @fontsource-variable/archivo wdth + @fontsource/jetbrains-mono 400/500 from .deps into app/fonts, replaces the Google Fonts links), window shown at once, and startup timings written to <userData>/startup-log.txt (~/.config/CalcGineer/startup-log.txt on Linux, %APPDATA%\CalcGineer on Windows). .deps/package.json now lists the fonts and xlsx.
- 1.2.6: page button on the toolbar (#btnPage + #pagePop, before the sheet menu): paper size, portrait/landscape, and "Margins, header and footer…" (opens Settings). syncPageUi() runs from applyPageLayout, so Settings, opening a sheet or switching documents keep it in step. fitToolbar: tight mode first (also slimmer page/view buttons), then the page button is hidden, then the insert buttons go into the menu.
- Also in 1.2.6: "Reopen my documents" is off by default in the desktop program (window.cgNative: pref keepDocsDesktop, must be true to keep) and on by default on the web (pref keepDocs, must be false to turn off).
- Themes: Settings → Theme (prefs.theme → data-theme on <html>, set by a small script in <head> before drawing). Values: '' automatic (system light/dark), light (green), grey, blue, sand, contrast, dark, graphite. The dark @media block now only applies without data-theme. __CG_TOP strips data-theme so exam files don't inherit the teacher's theme. The sheet itself keeps its Sheet colour setting.
- Number format (sheet menu → Format): engine setNotation('auto'|'fixed'|'sci'|'eng') with fmtReal() used by fmtNum and the unit branch of valueTex; state.notation per sheet; the view button shows "3 dec · eng". Fixed falls back to the normal format when a value would round to 0; sci/eng drop ×10⁰.
- Number format (sheet menu → Format): engine setNotation('auto'|'fixed'|'sci'|'eng') with fmtReal() used by fmtNum and the unit branch of valueTex; state.notation per sheet; the view button shows "3 dec · eng" (fitToolbar re-runs when it changes). Fixed falls back to the normal format when a value would round to 0; sci/eng drop ×10⁰.
- Undefined name errors: defineHtml() adds a "Define p above" button (.err-def) to the message, on the sheet and in the inspector preview; it adds "p := " at the formula's place, makeRoomFor pushes the rest down, and editing starts there.
- 1.2.7: number formats Decimal (= 'fixed') and Percentage ('pct': plain numbers × 100 with %), per region too (inspector select next to digits → ns.nfmt; engine fmt[i].notation). Grey theme has more contrast; <option> colours follow the theme with the chosen one in the accent colour; selected palette tabs and pressed menu toggles are clearer.
  Electron: graphics acceleration off by default on Linux (app.disableHardwareAcceleration; View → "Use graphics acceleration" stores prefs.json gpu); the startup log also records first paint, window shown and any stopped child process.
- 1.2.7: number formats Decimal (= 'fixed') and Percentage ('pct': plain numbers × 100 with %), also per region (inspector select next to the digits → ns.nfmt; engine fmt[i].notation). Grey theme has more contrast; <option> colours follow the theme, the chosen one in the accent colour; selected palette tabs and pressed menu toggles are clearer.
- Unit field in the formula editor (unitField(): .ed-row holds the code input and a .ufield box when the line ends in = or ?= with an optional unit). Tab or → at the end moves into it; it rewrites the text after the last showing =; its list (.uf-list) offers UNIT_GROUPS units with the result's dimensions (% and ‰ for plain numbers).
- "not a unit" errors name the text, like “L/min” isn’t a unit.
- Electron: graphics acceleration off by default on Linux (View → "Use graphics acceleration (after a restart)" → prefs.json gpu); the startup log also records first paint, window shown and any stopped child process.
- 1.2.8: "=?" is read as "?=" (normalizeTypography; the unit field's showSplit skips the ? too). The reported "L/min isn't a unit" came from "Q := …=?   L /min", where "? L /min" was taken as the unit.
- Option colours are no longer set (only option:checked): a colour set on <option> stays dark on Windows' blue hover highlight.
- Windows: the portable .exe unpacks the whole program (~300 MB) to a temp folder at every start, which takes several seconds before Electron even starts (so the startup log can't see it). Use the installer, or the zip target (`electron-builder --win zip`: unzip and run CalcGineer.exe), which start at once.
- Unit field list: all fitting units when opened (filtered only while typing), the current one marked (.cur); candidates are UNIT_GROUPS plus UF_EXTRA (a longer list of common engineering units).
- Result box: the showing sign is part of the box now ([= | unit ▾]). unitField keeps sign/unit; the input holds only the formula; compose() writes reg.text = formula + sign + unit. takeSign(): = / ?= / =? typed at the end of the formula moves into the box; a second = in the empty box gives ==; Backspace in the empty box removes the sign; clicking the sign toggles = / ?=. onEditKey doesn't delete a line whose formula is empty while a sign is kept (input._tail).
- 1.3.0: formulaFields() replaces unitField(): after the formula input come (1) a value-unit box (.vfield) while the formula is just `name := number` (VALUE_DEF; a space + first letter of a unit after the number moves into it; existing "p := 6 bar" is split on opening when isUnitText), (2) a faint "=" button (.ufield-ghost) when nothing is shown yet (hidden for equations, function definitions, Given, notes; click = '=', Shift+click = '?='), (3) the result box [sign | unit]. listBox() is the shared box+list; value units list unitsLike() (same dimension, from UNIT_GROUPS + UF_EXTRA). reg.text = formula [vunit] [sign unit]. Tab / → walk formula → value unit → result box (or the = button); ← / Shift+Tab walk back.
- 1.3.1: clicking the sign in the result box goes round = → ?= → nothing (the faint = returns; the unit is remembered) → =.
- 1.3.2: the value-unit box is switched off again (V stays hidden; a value's unit is typed in the formula, p := 6 bar). The result box writes its unit in brackets when it has / * ^ or several parts: "= (L/min)" (wrapUnit/unwrapUnit; applyTarget strips brackets around the whole target). Plain units and everyday times (h min) stay unbracketed.
- 1.3.3: the name/unit suggestion list (usug) starts with nothing chosen (usugActive -1): Enter keeps what was typed and finishes, Tab only closes the list; ↓/↑ or a click chooses.
- 1.3.3: the name/unit suggestion list (usug) starts with nothing chosen (usugActive -1): Enter keeps what was typed and finishes, Tab only closes the list; ↓/↑ or a click chooses. The result box's list starts with "Auto" (empty unit; listBox keys.auto).
- 1.3.4: Terms of use (as in PneuGineer, adapted: education only, no warranty, liability, responsibility incl. exams, data stays on the device, statutory rights, changes, MIT licence © 2026 bibbi88, third-party licences). #dlgTerms, TERMS/TERMS_VERSION in app.html; shown at start until "Don't show this again" + "I agree" (localStorage calcgineer:termsAccepted = TERMS_VERSION; bump the version when the substance changes); not in exam copies. Readable from Settings → About and Electron Help → Terms of use (#btnTerms). test.py sets the accepted key with an init script.
- 1.3.5: deleting ( or [ with Backspace/Delete also deletes its closing bracket (math editor keydown). Save as button (#btnSaveAs) next to Save. Renaming a tab whose sheet has a file warns that Save still writes to the old file name. Desktop close with unsaved changes: Save… / Don't save / Cancel (main.js will-prevent-unload; Save runs window.__cgSaveForClose() = saveSheet(), then closes if saved). The inspector's start page links to the terms (data-terms).
- 1.3.6: bracket pairs are deleted together in every formula field (pairDelete() in hl(): Backspace/Delete on ( [ removes the closing one, on ) ] the opening one). The Save as button shows only in the desktop program (window.cgNative); elsewhere Shift+click Save or Ctrl+Shift+S.
- 1.3.7: while typing, * shows as a bold · in the editor overlay (highlightHTML; the text keeps *).
- 1.3.8: opReplace() in hl(): an operator typed right after another one (+ - * / ^) replaces it (a + * b → a * b); a minus after * / ^ stays (2 * -3, 10^-3); not inside quotes, not after . (element-wise), not in notes.
- 1.3.9: ( typed at the end of a formula (only ) and spaces after it) comes with its ), the cursor in between; ) typed in front of a ) with the brackets in pairs steps over it. The tip bar describes Shift+←/→ and Ctrl+Shift+←/→ selections (brackets wrap them; anything else types over) next to Shift+Space.
- Flatpak bundle made here by hand (no Flathub access to run flatpak-builder): linux-unpacked → files/main, a bin/calcgineer wrapper (--no-sandbox, ozone auto), desktop/metainfo/mime/icon, metadata with runtime org.freedesktop.Platform 24.08, `flatpak build-finish` (ipc, wayland, fallback-x11, dri, xdg-documents, xdg-download), `build-export`, `build-bundle --runtime-repo=https://dl.flathub.org/repo/flathub.flatpakrepo`. flatpak/README.txt explains installing it; the recipe (with the Electron BaseApp and zypak) remains for building on a computer with Flathub.
- Flatpak fixes: the .desktop Exec line is plain 'calcgineer %F' (the @@ markers made installing fail); runtime moved to org.freedesktop.Platform 25.08 (24.08 is end-of-life), in the bundle and the recipe (base 25.08).
- 1.4.0: pairDelete() also works on selections: deleting a selection that holds a bracket deletes its partner outside the selection too (a double-clicked ) or ((, a selected '(2 +'); bracket pairs are matched over the whole formula.
- 1.4.1: opReplace / pairDelete / takeSign / Tab-to-box now count the cursor in the text as shown (π, not pi: input._raw()), which made "π*D^" turn into "π^D". Copies and exam files made in the desktop program get web addresses for math.js, KaTeX, jsPDF and the fonts (build.py injects window.__CG_VENDOR_MAP; webRefs()/webUrl() in both copy builders) — before, math.js (vendor/math.js) was dropped, so exam files showed nothing. The library footer has three clear buttons (Export / Select / Import, .lf-btn with icons).
- 1.4.2: Matrix tools from a friend's fork (step 1, the text editor; the MathLive typeset editor was not taken): engine rows, cols, augment, stack, submatrix (ORIGIN-aware, rawArgs), eigenvals, eigenvecs; FN_HELP cards; Insert → Matrices gets Matrix… (Ctrl+M size grid, .mat-pop; inside a matrix it resizes), + row, + column, − row, − column (matrixAt / writeMatrix / matrixEdit in app.html), Tab / Shift+Tab between matrix cells. Engine functions without math.js typesetting (UPRIGHT_FNS) are written upright. Symbolic ODE solve (y(t) := [...], solve, y) now takes units: t in the unit of the starting point, y in the unit of its starting value; "… == 0" holds whatever the unit. "f(t) == v, solve, t" puts in a sheet function's formula when it can't be rearranged as written. Checked against a worksheet tools sheet (ventilated room, 16.479 min); tests added.

## Typeset editor, ranges, solve-block constraints, About (1.5.0)
- **Typeset editor (MathLive 0.109.2).** Toolbar button #btnTypeset (Edit group, aria-pressed) → setTypeset() → prefs.typeset (a setting of the browser/program, not of the sheet). loadMathLive() loads MATHLIVE_URL (defined next to JSPDF_URL in the cgLibrary script, so the copy builders rewrite it with webUrl; build.py vendors it plus its fonts to app/vendor/ for Electron). mlState none/loading/ready/failed.
  - mountEditor → mountTypesetEditor(reg, el, pos) for math lines when typesetOn() and mlState === 'ready'; returns null (→ text editor, region class .ml-astext shows a small "text" tag) when the line can't be shown exactly: toLatex fails, or fromLatex(mf value) isn't sameLine() with the text (canon text compare, else math.js toString compare).
  - A hidden <input class="code ml-proxy"> stands in for the typing box: its value getter is toAscii(CGTex.fromLatex(mf latex)) (only after an edit; untouched lines keep their text exactly), the setter writes toLatex(toGreek(v)) into the math-field. selectionStart/End = length when the caret is at the end, else 0; focus/select/setSelectionRange go to the math-field. So formulaFields (result box, = / ?= / ==), onEditKey, startRegionAtCross, the inspector and the tips work unchanged.
  - Keys: math-field keydown (capture) is forwarded to the proxy (onEditKey, formulaFields' Tab/→); ↑ ↓ go to MathLive first and on to the neighbour line only when the caret didn't move; Space runs moveAfterParent (leaves sub/sup/fraction/root; inside \left( it types a space); " on an empty line makes a note. A document keydown catcher (`early`) passes keys typed before the math-field has focus into it (typedText). ML_SHORTCUTS: : → \coloneq, == → \boldsymbol{=}, <= >= != sqrt pi; no Greek shortcuts (they fired inside words: "pin" → p∈). Ctrl+Z in a math-field is the sheet's undo (stopPropagation in the global handler).
  - Palette buttons while typing typeset: insertText → mlInsert(mf, tpl): MAP for __frac/__div/__paren/^/:=/==/*, = and ?= go to the end (→ result box), other templates through toLatex with | as a placeholder (#?); the other __ buttons say to use the text editor.
  - typeset.js: toLatex is a small precedence parser (a/b → \frac unless the chain has space-multiplication like 3 m/s; names → letters with _{sub}, \dot{m} for mdot, Greek via \alpha …, functions → \operatorname{…}\left(…\right), sqrt → \sqrt, [a, b; c, d] → bmatrix, strings → \text{"…"}); fromLatex lexes MathLive's LaTeX and joins letters into names, puts a space between a number and a name (6 bar), brackets fraction parts only where needed (needParens), \bm{=} → ==, \coloneq → :=, ''…'' in \text → ".
  - test_typeset.py: typing with real keys (p_t: 6 bar, a fraction, a power of a bracket, sqrt), results, the switch, and opening every line of test.py's SHEET in the typeset editor changes none (77 typeset, 1 as text).
- **Ranges.** Indexing a range works: in v[i] the vector is used whole (freeRanges/evalNode skip args[0] of midx__), so y[2] = and y[i] (i a range) work. Element definitions v[i] := … and A[i, j] := … (engine elementDef: index ranges or single indices, ORIGIN, gaps 0, an existing vector keeps its other values; makeRunner treats them like sym lines).
- makeRunner (graphs, sweeps) now reads ranges in words (rangeSyntax) and works formulas using ranges value by value (st.ranged → evalNode); before, ranges were skipped there.
- **Graph range vs range** (computePlot): when the x variable is a range/vector on the sheet and a curve's value is a list of the same length, it's drawn through those points (s.ranged); empty From/to = the range's min/max (placeholder "auto"); guessPlot sets up y vs x for the last range result above. Line-between-points curves accept one vector for all x or all y values. listOf(v) = values of a vector/row/column or null.
- **Table view.** reg.ns.tbl (saved with the region, ~{"tbl":1} in the text form): rangeTableHtml() renders a list result as a scrolling table (.rt-scroll, max 264 px; all rows in print) with an index column (ORIGIN 0/1), the range it was worked out over (engine evalNode sets value._over = {name, vals}; applyTarget keeps it) and the values in one unit; up to 2000 rows. Results carry `shown` (the value after the target unit) for this. Inspector select F.tblSel (Column/Table, only for list results), right-click Show as a table / Show as a column (setTableView).
- **Solve blocks.** Inequalities after Given (x > 0, L <= 2 m, a + b <= 10 m): evaluateSheet adds them to block.cons (r.kind 'eq', r.ineq); topLevelIneq/isIneqLine. solveSystem(cons, names, scope, opts): bounds on one unknown are kept by projecting every step (strict ones with a tiny margin), other inequalities are penalty residuals; starting points: the guesses mirrored into the bounds, then ×(−1, 2, ½, 10, 0.1, −2, −½) and bound midpoints. Clear errors when constraints contradict or no solution keeps them. minerr(x, y): like find but returns the least-squares closest point (equal weights, several starts) with a note on how far off it is; solveLine handles find|minerr. Palette: minerr(), "x > 0", and an Indexing group (x[i], v[i] :=). FN_HELP.minerr, tips, autocomplete.
- **About & licences.** #dlgAbout (openAbout; Settings → About & licences, data-about links, hidden #btnAbout for the Electron menu Help → About CalcGineer and licences): version, CalcGineer's MIT licence (© 2026 bibbi88) and each library's licence text from src/licenses.json (embedded in the app script via /*@licenses.json@*/, so copies and exam files have it). Terms section 9 lists MathLive.
- Help: new topic typeset-editor (64 topics); ranges (x[i], v[i] :=, tables, graphs), solve-blocks (constraints, minerr), graphs, editing keys, settings (About). helpContext adds @typeset @rtable @index @constraint minerr.
- Electron version 1.5.0. Rebuilt here: release/linux-unpacked (npm install + `npx electron-builder --linux dir --x64` in a copy of dist/electron; started under xvfb), flatpak/calcgineer-linux-x64.tar.gz, and the hand-made bundle CalcGineer-1.5.0.flatpak (flatpak installed with apt; files/main + bin/calcgineer wrapper with --no-sandbox, metadata for org.freedesktop.Platform 25.08, build-finish / build-export / build-bundle as before). Not rebuilt: Windows installers, AppImage, rpm.
- The project zip leaves out dist/calcgineer-flatpak.zip and the .flatpak (they are big and sent separately); `kit/flatpak/` has everything to remake them.

## Both editors alike (1.5.1)
- Every Insert-palette button works in the typeset editor (test_palette.py: 238 buttons, same line in both editors; ÷ and a⁄b make a real fraction there, ′ = '). mlInsert: __matrix → openMatrixPicker(mf) → mlInsertMatrix (bmatrix of #? boxes); __addrow/__addcol/__delrow/__delcol → mlMatrixEdit (MathLive addRowAfter, addColumnAfter, removeRow, removeColumn); __transpose → ^{\intercal} (read back as ᵀ); __grow → mlGrow; __unit → mlToggleUnit; == → mlTex(\boldsymbol{=}).
- Keys in the typeset editor (test_keys.py: the same keystrokes give the same line in both editors): : → := once per line (= right after it steps over), == inside the formula, Ctrl and + bold equals, Ctrl+1 ᵀ, Ctrl+F7 prime, Ctrl+M matrix, Tab/Shift+Tab next/previous empty box (moveToNextPlaceholder) before the result box, Ctrl+G (mlCtrlG, CTRL_G/LATIN_OF), Ctrl+Shift+G Greek panel (insertGreek → CGTex.charTex), Ctrl+Shift+U (mlToggleUnit: finds the n-th name before the cursor, runs toggleUnit on a shim), Shift+Space (mlGrow: extendToPreviousWord for a name/number, else the shortest range ending where the formula before the cursor ends, compared in long LaTeX form since MathLive writes \frac12; then extendToGroupStart/End, then moveAfterParent to take the parent), ( and ^ with a selection wrap it, an operator after an operator replaces it.
- mlTex(mf, latex) inserts and resets bold after the bold equals (applyStyle weight normal; otherwise the letters typed next were bold, \bm{=b}). fromLatex reads \bm{= …} as == followed by the rest.
- Suggestions (usug) and function cards in the typeset editor: showUsug/acceptUsug take the word before the cursor from mlTextBefore (atoms of the cursor's group via getValue(k−1, k)); acceptUsug deletes that many atoms and inserts the LaTeX; mlFnTip.
- $name (always the unit) is \mathrm{name} in the typeset editor; fromLatex turns \mathrm{x} back into $x when CGTex.isUnit(x) (set by the app to eng.isUnitName).
- MathLive's fonts: MathfieldElement.fontsDirectory = fonts/ next to the script (by default it looked inside "mathlive.min.js/fonts" and fell back to other fonts).
- Electron 1.5.1; Linux build and CalcGineer-1.5.1.flatpak rebuilt the same way as 1.5.0.

## One click typeset, double click text (1.5.2)
- A click on a formula (not on its result, which still picks the result for copying; not notes, graphs, images, areas) opens it in the editor the Typeset button stands for (1.5.3: typeset when on, text when off): pointerup → startEdit(id, null, typesetOn() ? 'typeset' : 'text'). A double click opens the text editor: startEdit(id, null, 'text'), and the second click on a line already open typeset (pointerdown on the editing region within 450 ms of the first) remounts it as text.
- editStyle ('typeset' | 'text' | null) is the editor in use: set by those clicks, kept for ↑ ↓ to the next line, cleared for new lines at the crosshair (startRegionAtCross) and by the toolbar button, so new lines follow prefs.typeset. wantTypeset() = editStyle or typesetOn(). If MathLive isn't loaded yet, the text editor opens and the typeset one replaces it when loaded.
- Selecting a formula without editing it: Shift/Ctrl+click, a marquee, or Esc while editing. Help, sheet hint and tips say so.
- Electron 1.5.2.

## Row vectors, typeset editor details (1.5.3)
- [1, 2, 3] is shown as a row (engine: exprTex ArrayNode handler for one-dimensional arrays; rangeTex(…, vector=true) writes non-range 1-D vectors as a row, long ones with ⋯). Ranges and data-table columns (n×1) stay columns. math.transpose is overridden so a 1-D vector transposes to an n×1 column (math.js left it as it was). The values stay math.js 1-D vectors, so A * v, dot, lsolve work as before (A * v also comes out 1-D, so it shows as a row).
- Typeset editor: * types \cdot; a click inside the field places the cursor (the region's user-select: none had stopped MathLive: `.region math-field.ml-ed { user-select: text; touch-action: auto }`); syncTypesetAnswer(el, renderEl) after each render puts the result (.res, .err-short, .redef-tag, .rt-res) in .ml-ans right of the field and hides the region's .render > .eq while typing typeset (class ml-on); notes, hints and .err-msg stay below.
- test.py checks the row/column display; test_typeset.py the answer beside the field, caret placement by click, *, and one click with Typeset off → text editor.
- Electron 1.5.3.

## Real row vectors (1.5.4)
- The user doesn't need older sheets to keep working, so [1, 2, 3] is now a 1 × 3 matrix: engine prepare() ends with rowVectors(), which wraps every one-dimensional ArrayNode in a row (the rows of a matrix stay rows). [1; 2; 3] is 3 × 1. Row · column = number, column · row = matrix; A * row is an error, with a message saying a column is [1; 2] (cleanError). dot (no units) flattens two vectors of any shape; cross, norm, linterp, sum, max, indexing already took rows.
- v[i] := … makes a column (elementDef)'s v_i :=.
- Help (matrices) says so. Electron 1.5.4.

## Installers (1.5.4)
- Built here from a copy of dist/electron (npm install there once): `npx electron-builder --linux AppImage rpm --x64` (rpm needs `apt-get install rpm`), `npx electron-builder --win nsis zip --x64` (needs Wine: `dpkg --add-architecture i386 && apt-get update && apt-get install wine wine64 wine32:i386`, then `wine wineboot --init` under xvfb-run). Results: CalcGineer-1.5.4.AppImage, calcgineer-1.5.4.x86_64.rpm, CalcGineer Setup 1.5.4.exe (per-user NSIS installer, folder can be chosen), CalcGineer-1.5.4-win.zip (unzip and run CalcGineer.exe). Not code-signed: Windows SmartScreen warns once. macOS (dmg) has to be built on a Mac.
- Everything is inside: math.js, KaTeX, jsPDF, SheetJS, MathLive + its fonts (app/vendor), Archivo + JetBrains Mono (app/fonts), CoolProp module, the help. Checked by running the Linux build in a network namespace with no internet (`unshare -n`, loopback up for the debugging port): sheet, units, CoolProp, typeset editor and its fonts all worked. The only web addresses left are in __CG_VENDOR_MAP (used for exam files and copies made from the desktop program, which are opened in a browser) and licence links.
- The installers are big (90–140 MB) and not kept in the project zip.
- Flatpak (hand-made bundle, no flatpak-builder or network runtime needed; the user installs the runtime from Flathub):
  1. `npx electron-builder --linux dir --x64` in the dist/electron copy → release/linux-unpacked.
  2. A build folder `app/` with `metadata` ([Application] name=io.github.calcgineer.CalcGineer, runtime/sdk
     org.freedesktop.Platform|Sdk/x86_64/25.08, command=calcgineer; [Context] shared=ipc; sockets=x11;wayland;fallback-x11;
     devices=dri; filesystems=xdg-documents;xdg-download; [Session Bus Policy] org.freedesktop.portal.Desktop=talk),
     `files/main/` = linux-unpacked, `files/bin/calcgineer` = `#!/bin/sh` + `exec /app/main/calcgineer --no-sandbox
     --ozone-platform-hint=auto "$@"` (chmod +x), `files/share/` = applications/*.desktop, metainfo/*.metainfo.xml (add a
     <release> per version), mime/packages/*.xml, icons/hicolor/512x512/apps/*.png (from flatpak/), and `export/share` with
     the same desktop, metainfo, mime and icon (the ids as in flatpak/).
  3. `flatpak build-export repo app && flatpak build-bundle --runtime-repo=https://dl.flathub.org/repo/flathub.flatpakrepo
     repo CalcGineer-<ver>.flatpak io.github.calcgineer.CalcGineer`. Install: `flatpak install --user CalcGineer-<ver>.flatpak`.
- User-facing CHANGELOG.txt (what's new per version) was given with the 1.6.35 Windows setup zip for sharing; it's in the
  project root now — add to it with each delivery.

## Typeset editor by default; Open recent (1.6.0)
- The toolbar Typeset button is gone. Settings → Formula editor (#setEditor: typeset | text, prefs.typeset, default typeset; setTypeset()). One click on a formula opens the chosen editor, a double click the other (also switching a line already open: pointerdown on the editing region within 450 ms). New lines at the crosshair use the chosen one. A replaced editor's blur no longer ends the editing (input.isConnected / mf.isConnected checks), which made a double click with Text chosen close the line.
- Subscripts: F_a_b = F with the subscript a,b (F_{a,b}); F_a__b = a nested subscript (F_{a_{b}}), in the engine (subTex splits at the first __) and the typeset editor (typeset.js subTex; fromLatex sub() writes __ for a subscript inside a subscript and _ for a comma). Typing: F _ a , b and F _ a _ b. mf.scriptDepth [2, 2].
- Desktop program (main.js): prefs.json lastDir and recent (10, newest first). startDir() for the open/save dialogs; remember(p) after open, save-as, every write, and files opened from the command line or a double click; app.addRecentDocument. File → Open recent submenu (+ Clear the list). IPC cg:recent, cg:open-recent (only paths in the list; allows them like picked files), cg:clear-recent; preload recent/openRecent/clearRecent. Page: #btnOpenRecent (▾ after Open, only when window.cgNative.recent) with #recentPop. Tested in the built Linux program with a seeded prefs.json (list, a missing file left out, open, save back).
- Web version: showOpenFilePicker/showSaveFilePicker get id 'calcgineer-sheets', so Chrome/Edge remember the folder last used (per site, across visits; Open and Save share it). Other browsers: the file input starts where it was last time, saves go to downloads; the save-name dialog (#saHelp) says how to get Firefox's save dialog (Always ask you where to save files) and that inside claude.ai the file is offered for download (file pickers aren't allowed in the embedded page).
- Tests: test_typeset.set_editor(pg, kind) switches the setting; checks for the default, Q_b_a and both click orders.
- Electron 1.6.0; 1.6.1 adds the subscript a,b (F_a_b) and nested subscripts (F_a__b).
- 1.6.2 (typeset editor): operators (: * + = ^ … bold equals) leave a subscript first (keydown, mlLeaveSubscripts, before the
  operator handlers); `_` in a subscript inserts a comma, a second `_` right after turns it into a nested subscript;
  live unit colouring (mlRecolor: nameKinds matched to atoms, numbers skipped; clears all colour then applies runs, so a
  colour can't stick to a subscript); readMf falls back to mlUncolor() if a stray colour makes the LaTeX unreadable;
  units listed in name suggestions; Enter accepts a picked suggestion; uv chooser hidden in typeset; Ctrl+Shift+U keeps
  the cursor; Ctrl(+Shift)+←/→ by word; ?= substitution shown right of the field (engine substTex).
- 1.6.3: mf.onInsertStyle = () => ({}) (typed text never inherits a colour; colours only from mlRecolor); forced unit
  drawn \textcolor{forced}{\mathrm{A}} (upright, so Ctrl+Shift+U is visible on an undefined unit name); unitKinds: a
  defined name after * or / is a variable even in a unit chain (p*$A*A, as the engine reads it); mlWordMove (Ctrl+←
  to name/number starts, Ctrl+→ to ends, operators passed over; Shift grows the selection, anchor kept in mf._wordSel);
  Firefox: mlFocusOk/mlFocusFix (focus the shadow keyboard sink when the host has focus but MathLive doesn't), the early
  key catcher types into the box then, the first value is set again if it was lost while the box was set up,
  mlCaretStyle injects a style into the shadow root so the caret shows whenever the host has focus and doesn't blink.
  Firefox can't be run here (no Playwright Firefox, no network to Mozilla): those fixes are untested in Firefox.
- 1.6.4: early key catcher sends keys through the box's own keydown handler (typeIn: synthetic keydown, typedText only
  if not handled) and ignores untrusted events (it caught its own copy before: fast typing after the first letter gave
  a literal ':'); mlFocusOk = shadowRoot.activeElement is the .ML__keyboard-sink; click-to-edit puts the cursor at the
  end after 40 ms; Ctrl+Shift+U hides the suggestion list (mf._noUsug); Ctrl+↓ = usugOpen (showUsug force, first entry
  active) in both editors; nameWordAt takes $A as A; ^ inserts ^{#?}; mlSupBox puts the box back in an emptied power
  (not right after Backspace on the box); dead ^ (Shift+BracketRight etc.) inserts the power at keydown and the
  composition it starts is kept from MathLive (capture listeners), its remaining text typed through the handler.
- 1.6.5: on Linux (GTK input) a dead key comes as keydown "Process" (keyCode 229, code may be empty), not "Dead", and
  dead ^ then 2 composes "²", then a "â". Now every composition is taken from MathLive (capture listeners on the
  math-field for compositionstart/update/end and trusted beforeinput/input): a composition showing ^ gives the power box
  at once; the text it ends with is typed through typeIn (² ³ … ⁿ → 2 3 … n, â → a inside the power); the keyboard
  sink is emptied. Verified with real X key events: Xvfb :79, headed Chromium and the Electron build, xdotool key
  dead_circumflex / dead_diaeresis (xdotool maps a spare keycode; setxkbmap doesn't work in this Xvfb).
  Script: tools/realdead.py (not in the project zip).
- 1.6.6: suggestion list offers "Create parameter" (item type 'create', heading "New") for a name that is no variable,
  unit, function or constant; createParam() ends the edit, moves the line and everything below it down by the line's
  height (grid-rounded), adds  name :=  in its place and starts editing it. The unit/variable chooser is gone
  everywhere (updateUvPop and updateUvList only hide; the code is still there): the suggestion list, the unit colour
  and Ctrl+Shift+U do that job.
- 1.6.7: Create parameter takes the whole name from inside a subscript (mlFullName: leave the subscript, read the LaTeX
  before the cursor; mlAtomsBefore stops at the subscript's end), and with Ctrl+↓ (force) it is offered for a unit's
  name too (A → a new variable A), after the units.
  mlBranch(mf) reads MathLive's private model (mf._mathfield.model.at(pos).parentBranch: 'body', 'subscript', 'below'…)
  so mlInSubscript no longer moves the cursor; moving it while typing cancelled inline shortcuts like sqrt. Keep this in
  mind if MathLive is upgraded (the old moveAfterParent check is the fallback).
- 1.6.8: / right after a number's unit (mlAfterUnit: nameKinds of the text before the cursor) inserts a slash, not a
  fraction; superscript digit keys (²) give the power; a ^ within 1.5 s of a dead ^ is swallowed (else ^(^2));
  the suggestion list is refreshed on ←/→/Home/End/pointerup (shown at a name, hidden elsewhere); mlTextBefore reads
  the line's LaTeX when the cursor is right after a group (h_hmp|) and acceptUsug then selects the name (mlSelectBack);
  Ctrl+G uncolours the letter first; Ctrl+Shift+U taken by IBus (composition "u" within 600 ms of a Ctrl+Shift keydown)
  still toggles and the input method is reset (sink blur/focus) — untested with real IBus; the early key catcher also
  forwards Enter/Tab/Esc/Backspace/arrows and retries the focus after each key (in the Electron build, with real X
  events, the focus stayed on the sheet while typing fast after the first letter, so a quick Enter was lost).
  Real-event scripts: tools/el5.py (Electron, xdotool), tools/realdead.py (Chromium).
- 1.6.9: the 1.6.8 "/ after a unit is a slash" is reverted (the user wanted MathLive's fraction). Instead fromLatex
  brackets a fraction that is multiplied by what comes before it (100·\frac{L}{min} → 100*(L/min)), so it is read as
  shown. Dead ^ on Windows/Firefox: the Dead keydown is noted before the isComposing return; a ^ (or ²) that arrives
  as input text (beforeinput, not a composition) is taken from MathLive and typed through the handler, without a
  second power box (simulated with CDP: Dead keydown then insertText "^2", or "^" then the key 2). Issue "first key
  lost about every second new field" (user, Windows): not reproduced in Chromium/Electron on Linux.
- 1.6.10: user: the box appears but without the first letter. Not reproduced; safety net: startRegionAtCross sets
  mf._first and checks (0–1000 ms and on each input) that the line starts with that letter, else types it at position 0
  (cancelled by Backspace/Delete/Esc/Enter). A box dragged while editing ends the editing (the box's regions stay
  selected; Delete went into the editor before). A click on the grip ⠿ only selects. Create parameter is offered for a
  unit's name too (N), last.
- 1.6.11: Space in the typeset editor selects one name to the left each press (mlWordMove left+extend; worksheet tools), except
  after a number or a unit-coloured name (the space before a unit) and inside a group (leaves it, as before;
  mlSpaceSelects). = or ? typed inside a formula moves the cursor to its end first (both editors; not after : < > ! and
  not in a note). Colours: sanitizeDoc keeps only #rrggbb sheetColors under bg/text/unit/result/grid, paperColor must be
  a known preset or custom; applySheetColors drops a chosen colour with contrast < 1.6 against the sheet (grid < 1.03);
  prefs.theme must be a known theme (head script and prefs load); the colour pickers are synced at startup. Help:
  the typeset editor topic rewritten as the main formula editor page (key table, suggestions, Create parameter, units,
  result, selecting); editing keys, selection keys, Shift+Space, unit rules and the shortcut table updated.
- 1.6.12: Space is pure worksheet tools: at the top level of the formula it always grows the selection one name/number to the
  left (also after a number or a unit; units are typed without a space, 5m, compound ones with *, 5kg*m); in a group it
  leaves it. == inside a formula: the first = jumps to the end (proxy._eqJump / inputEl._eqJump remembers the text
  before the cursor, or the character position in the text editor); a second = within 2 s in the result box takes the
  sign away and puts the bold equals there (typeset: mlOffsetAfter finds the offset again, as the line is redrawn;
  input._eqBack keeps the result box's blur from ending the line).
- 1.6.13: Space starts at the cursor: a new selection begins at the nearest name on its left (a·|b → a, not a·). In a
  group (power, subscript, fraction, root) Space no longer leaves it: mlSpaceGrow selects the group's content
  (extendToGroupStart/End), then the whole parent (from the last offset before it in the parent's branch, found with
  mlBranchAt = model.at(k).parentBranch, to moveAfterParent), then word mode outwards. → leaves a group. Tests that
  used Space to leave a subscript use → now.
- 1.6.14 (ribbon layout test) was removed again in 1.6.15, at the user's request.
- 1.6.15: typeset.js CALC: integral(f,x,a,b) ⇄ \int_{a}^{b} f\,\mathrm{d}x, integrate(f,x) ⇄ \int f\,\mathrm{d}x,
  diff(f,x[,n]) ⇄ \frac{\mathrm{d}^n}{\mathrm{d}x^n}\left(f\right), Sum/Prod(f,i,a,b) ⇄ \sum/\prod_{i=a}^{b}\left(f\right)
  (fromLatex: isD/skipD find the d of dx, groupAfter reads the operand); palette buttons in the typeset editor so
  insert typeset forms, the cursor in the integrand (a \diamond marker swapped for a placeholder); Tab wraps to an
  earlier empty box; Tab with the suggestion list open and nothing picked moves on. Matrices palette: [a, b, c],
  [a, b; c, d], A[i, j] and transpose() removed (Aᵀ stays). .ml-matbar above the field while the cursor is in a matrix
  (mlInMatrix: an 'array' ancestor in MathLive's model): + row, + column, − row, − column, Aᵀ. < and > are inserted by
  CalcGineer (MathLive took the Nordic key left of Z, code IntlBackslash, for \ and entered LaTeX mode); = after < > !
  gives ≤ ≥ ≠. Verified with real X key events (keycode 94).
- 1.6.16: the toolbar's Typeset button is back (#btnTypeset, aria-pressed, setTypeset; the same setting as Settings →
  Editing a formula). A double click no longer swaps the editor (both the second-pointerdown remount and the dblclick
  startEdit with the other style are gone): one editor at a time, chosen by the button. While the typeset cursor is in
  a matrix the inspector palette switches to its Matrices tab (mf._palBefore remembers the tab to go back to).
- 1.6.14: Settings → Layout (prefs.layout: classic | ribbon; a test). Ribbon: #ribbon (after header.appbar) has
  #rbTabs (one tab per PALETTE category plus a coloured tab named after #inTitle) and #rbPanel, into which #inBody is
  moved (setLayout; back after .in-head for classic). CSS lays the inspector's sections side by side (.rb-panel >
  .in-body > *, 300 px wide, scrolling); data-tab="pal" shows only the Insert section (:has(.pal-tabs)) and a ribbon tab
  clicks the inspector's own palette tab button, so all palette code is reused. A MutationObserver on #inTitle brings the
  selection's tab to the front; the inspector column is hidden except while the help pane is open (body.rb-help). Not in
  exam files.
- 1.6.17: strictly typeset. Every formula line opens in the MathLive editor when Typeset is on, also one with an error;
  the old fallback to the text editor (sameLine check, the "TEXT" tag .ml-astext) is now only for a line MathLive can't
  read back at all (sameLine was removed). typeset.js toLatex(text, { lenient: true }): unclosed ( | [ calls and vectors
  stay open (\right. / \lbrack), what is missing after an operator, := or a comma gets \placeholder{} (fromLatex reads it
  as nothing, so an untouched line reads back the same), unknown characters and odd names become \text{…} (textEsc;
  fromLatex keeps any character in \text, and rawArg reads \# \{ …), an open string runs to the end, a name ending in _
  gets an empty subscript box, 1..5 is a range (number regex), CALC forms (∫, d/dx, Σ) need their variable or are written
  as a call. Tokens carry .at; opts.errAt marks the token at the error (or the end: the last box) in opts.errColor.
  The editor's proxy setter always uses lenient (complete lines come out as before). On the sheet, an error line without
  engine TeX is drawn with KaTeX via errorTex(code, pos) (\coloneq → \coloneqq, boxes → \square, unit colours mapped,
  the error in eng.ERR_COLOR → .errc) when typesetOn(), else the monospace .err-code as before (also in exams with
  noTypeset). test_typeset.py: faulty lines shown typeset, opened typeset unchanged, an open bracket closed and a missing
  value typed in its box.
- 1.6.18: an inline solve (x := a == b, solve, x) gets the = box and result unit while typing (formulaFields' ghost was
  hidden for any line with ==; now not when the line has ", solve"). Both editors; test in test_typeset.py.
- 1.6.19: the usual matrix operators. Insert → Matrices: M⁻¹ (__inverse: ^-1 after the selection, bracketed if needed),
  |M| and |v| (__bars: bars round the selection), Mᵀ, u·v (inserts *, the engine's multiply override gives the dot
  product for same-length vectors), u×v (inserts ⨯, U+2A2F; × U+00D7 typed stays multiplication). Labels class .mop
  (palButton draws italic letters, raised ⁻¹/ᵀ). The det()/inv()/dot()/cross()/norm() buttons are gone; the functions still
  work. Engine: crossSigns in normEval turns u ⨯ v into cross(u, v) (operands: the one thing before/after, left to right);
  specialTex/matSymTex (MAT_SYM) show cross(u, v) as u × v, dot as u · v, det/norm as |…|, inv as M⁻¹ (not when the sheet
  defines a function of that name). typeset.js: ⨯ is a multiplicative operator (\times), MATS turns cross/dot/det/norm/inv
  calls into the same forms; fromLatex reads \times as ⨯ (the cross product; \cdot is still *). test.py checks u ⨯ v,
  cross() and inv() display and values.
- CalcGineer-1.6.21.flatpak (earlier 1.6.19) built here the same hand-made way (npm install + electron-builder --linux dir in a copy of
  dist/electron, started under xvfb; files/main + bin/calcgineer wrapper with --no-sandbox, runtime freedesktop 25.08,
  build-finish / build-export / build-bundle). Not rebuilt: AppImage, rpm, Windows.
- 1.6.20: whole rows and columns. In an index a lone : is all of that dimension (M[1, :], M[:, 2]), a: runs to the end,
  :b from the start, a:end works too. engine indexColons (first in normEval) writes them all__, a:end, start__:b;
  midxList(d, n, o, scope) gives the 0-based places (end/start__ put in as numbers: math.js won't take "end" from a
  scope); midx__ uses it. Display (indexTex/wholeIndex in both tex handlers): M[:, j]'s column M⟨j⟩, others
  M_{1,:}, v_{1:}. elementDef: M[:, j] := vector, M[i, :] := 5, v[2:] := [9; 9] assign into an existing vector/matrix.
  Typing : inside an index stays a colon in both editors (inIndexAt). typeset.js: ':' is an op/SEP.
  Insert → Matrices: M[i, j], M[i, :], M⟨j⟩ (inserts [:, |]), v[a:b] (typeset MAP entries with \lbrack … \rbrack).
  Inspector "Parts of a vector or matrix" (updateIndexTool; F.ixSec/F.ixSel/F.ixGrid, .ix-* CSS): pick a vector/matrix
  defined above; click a value → M[i, j] / v[i]; a row or column number → M[i, :] / M[:, j]; "all" → M; Shift+click a
  second value → a block M[a:b, c:d] / v[a:b], replacing the element the first click put in (F.ixLast). Up to 12 × 12
  drawn. ORIGIN := 1 respected. Tests in test.py and test_typeset.py.
- 1.6.21: typing M[1,:] in the typeset editor on a line without := gave M[1, :=]: getValue(0, position) leaves out a
  half-typed \left[ … \right], so inIndexAt saw no bracket. mlInIndex(mf) reads MathLive's model: the nearest
  'leftright' atom round the cursor with leftDelim [ / \lbrack and a name before it (an atom at the cursor that is itself
  a just-closed bracket counts as outside). test_keys.py: two cases.
- 1.6.22: Formula bar (as in Excel). prefs.fbar (browser/program setting, off by default): Settings → Formula editor
  checkbox #setFbar, and the sheet menu ▾ button #btnFbar (setFbar). #fbar (fx + #fbarBody) sits between header.appbar and
  #tabbar. syncFbar() runs after every refreshInspector (the old body is refreshInspector0): while on and the inspector is
  editing (inspMode 'edit'), F.eqSec (name := formula, = select, units, number format) is moved into #fbarBody and laid
  out in one row (.fbar CSS hides its label, Tips and help); otherwise it goes back to the top of #inBody and the bar shows
  a hint. Notes: "A note is edited in the inspector". Test in test_typeset.py.
- 1.6.23: the formula bar is a three-way setting, prefs.fbarMode 'inspector' (default) | 'top' | 'hidden' (fbarMode();
  old prefs.fbar true → 'top'): Settings select #setFbar and the sheet menu ▾ select #vpFbar (setFbar(mode)); the 1.6.22
  #btnFbar button is gone. syncFbar() now also runs after every syncVisibility (old body syncVisibility0), so the bar
  follows notes/kind changes; it only shows a formula while the inspector is editing an existing region. Hidden:
  F.eqSec gets .fb-hidden (display none) and F.numWrap (digits, notation, column/table) moves to its own inspector
  section F.numSec "Number format" right after it; other modes put numWrap back in F.eqSub. Tests in test_typeset.py.
- 1.6.24: the inspector's Preview (F.previewSec) shows only with the formula bar in the inspector; Top and Hidden hide it
  (.fb-hidden, set in syncFbar). Its "Fix it" buttons (unit mismatch) moved to their own unlabeled section F.fixSec,
  shown in every mode while there is a fix (updateFixes).
- 1.6.25: the inspector's Preview section is gone in every mode (F.preview kept unattached; "Fix it" stays in F.fixSec).
  Suggestions (usug): by default the list opens by itself only for a new name — one that isn't anything yet and that no
  variable or function here starts with — and then shows only "Create parameter"; units and known names need Ctrl+↓, which
  opens the full list and keeps it full until it closes (usugFull, set by showUsug(el, true), cleared in hideUsug).
  Settings → Formula editor → "Suggestions while typing" (#setUsug, prefs.usugAlways) brings back the list at every name
  and unit. test_typeset sets 'always' for its older list-content checks and checks the default; test_keys uses Ctrl+↓.
- 1.6.26: inspector stuck on its empty page while a line is edited (reported in Firefox with Pumpberäkningar.cgcl; not
  reproducible in Chromium, Firefox can't be installed in this workspace). The inspector is refreshed only at the end of
  startEdit → evaluate(); anything throwing before it left the inspector as it was. Now: startEdit runs evaluate() in a
  finally after mountEditor; the tail of evaluate() runs each step (pages, areas, sketches, row hints, toolbar, save,
  refreshInspector, tips, record) guarded with console.error('CalcGineer:', e); setSelection guards toolbar/tips; and a
  safety net inspCatchUp (canvas focusin/pointerup) refreshes the inspector when it shows another region or none. If it
  happens again, the browser console's "CalcGineer:" error names the step that fails.
- Windows: CalcGineer Setup 1.6.27.exe (earlier 1.6.26) built here (wine + wine32:i386 from apt, `npx electron-builder --win nsis --x64` in
  /home/claude/ebuild, a copy of dist/electron with node_modules). Not code-signed.
- 1.6.27: Space (mlWordMove) in the typeset editor: a number written right before a unit or name (32cm^3, 6bar) is a
  part of its own — digits followed by letters is a word boundary (numToName), letters then digits stay one name (eta2),
  1.5e3 stays one number (isExpo). So 32cm^3 selects cm^3, then 32 cm^3, as 32*cm already did. Test in test_typeset.py.
- 1.6.28: the Typeset button moved from the toolbar into the sheet menu ▾, under Show the grid (#btnTypeset, now
  .lbl-opt "Typeset editor"; the app's own texts say so; help.html still says "the toolbar's Typeset button" twice — the
  user's file). Hidden formula bar: "Number format" was repeated once per formula opened (F.numSec outlived buildEditor and
  kept the old .eq-num boxes); it is now made per editor (F.numSec._for === F.eqSec). Text editor Shift+Space: a name with
  its power, also with superscript characters (mm², s⁻¹), is a piece of its own (growSelection), so 20mm² grows ² → mm² →
  20mm² like 20mm^2. New test_layouts.py: 20mm^2 typed with US Shift+6, Swedish/Finnish and Norwegian/Danish dead ^
  (Shift + key right of Å), German and French dead ^, and the ² key, in both editors (DevTools key events with that
  browser language), then the Space / Shift+Space selections and the result 20 mm². Note: an input's .value is the
  tidied stored form (20m → "20 m"), _raw() what is typed: use _raw() with selectionStart/End.
- 1.6.29:
  - μm: typing μ (or µ) right before a unit (μm, μs, also 10μm) is the micro prefix — toAscii writes u (um), instead of the
    name "mu$m". A μ not followed by a unit name (μ_r, μx) stays the Greek letter. Old sheets with mu$m are not converted
    (the user: still in development, old files needn't keep working).
  - Teachers' lock: Settings → "Exam files and copies of CalcGineer" (#setLockSec, password field #setLockPw, Unlock,
    Lock again). The password is NOT in the project (public repository): only const LOCK = { salt, rounds: 100000, hash }
    (SHA-256 of salt + password, repeated; plain-JS sha256() because crypto.subtle is missing on http pages), set with
    `python3 tools/set-lock-password.py` (asks for it). prefs.teacher = 'v2:' + first 24 hex of the hash once unlocked,
    so a new password locks everyone again. The user knows the password; ask them, never write it into a file. test_typeset
    checks the lock on a copy of the page with a test password's hash (test-out/lock-test.html). teacherOn() hides/guards #selExam (Create exam file…) and #bkApp / saveAppCopy (Save CalcGineer with this
    library). Not real protection (client-side), just keeps the tools out of students' way. Hidden in exam files.
  - Graphs: Basic / Advanced at the top of the graph inspector (P.mode; when unset, graphMode() picks advanced only if
    something advanced is in use: own x, lines, data, right axis, log scales, limits, y2 unit). Basic = plotView(P): curves
    without lines and own x, all on the left axis in an automatic unit, linear, no data — used by computePlot and all
    drawPlot calls, so Advanced settings are kept. Basic inspector: Plot (functions, + Add function), x axis (Against, From
    … to with the values used as grey hints, Unit, and Values: a range from the sheet), status, Delete. Advanced: the long
    intros moved into Tips toggles (gcurves, gx), shorter texts. A curve of another kind in Basic says Advanced has a right
    axis.
  - Saved .cgcl files carry appVersion (from electron/package.json, put in by build.py as __APPVER__) and build (yymmdd)
    next to the format's version: 1. About shows "Version 1.6.x, build yymmdd".
  - Tips bar shortened (editing: one line of keys for the editor in use; outdated hints fixed); inspector Tips mention
    Ctrl+↓. help.html updated: typeset-editor, layout, toolbar, matrices (operators, rows/columns/parts, inspector grid),
    graphs (Basic/Advanced), exam-files and library-backup (password), settings, units (μ).
  - Tests: test_typeset (μm both editors, lock, graph modes).
- Under the logo: "v<appVersion> · <date made>" (.lv-n / .lv-d; build.py fills __APPVER__ from electron/package.json and
  __BUILDDATE__ as "5 Nov 2026"; the yymmdd build stays in the title, the About dialog and saved files). Keep raising the
  version in electron/package.json (and the metainfo) with each delivery: it is what users and files show.
- 1.6.30 (graphs):
  - Formula boxes in the graph inspector are typeset (mathInput(ph, val, onInput, known): a MathLive field with a hidden
    stand-in <input class="hl-input gx-proxy"> whose value/placeholder/focus/_setRaw bridge to it, so the old code keeps
    working; the text box when Typeset is off or MathLive isn't loaded — the inspector is rebuilt once it is). Units in
    the unit colour (toLatex with isUnit/isVar). Curves, line points, x variable, From/to and limits use it.
  - The sheet's keydown handler and typingInField() ignore keys typed in a math-field (Backspace in an inspector box
    deleted the selected graph).
  - Curves were drawn outside the frame: `.region.graph svg { overflow: visible }` also reached the inner plot <svg>;
    `.region.graph svg svg { overflow: hidden }`.
  - Empty From / to are worked out (computePlot autoEnd): a range's own ends; a value on the sheet: 0 … twice it; else
    0 … 10; one end typed and the other on the wrong side: ten units further. out.xEnds → the boxes' grey "auto <value>".
  - The x unit is on the From … to row (both modes). Line between points: placeholders and an italic hint "A line through
    (5, 5 kN) → (10, 5 kN)". Advanced: a y axis choice under each curve (y auto / left / right, c.axis).
  - Advanced → Basic when Basic would hide something: a warning in the inspector listing it (lines, own x ranges, right
    axis, data, log scales, limits, y unit) with Switch to Basic / Stay in Advanced.
  - Plotting changes only the x variable (sweep: a copy of the sheet's scope with x set; no re-run of the sheet). A curve
    whose formula doesn't use x (Q_pump := V_p*n_p*eta_vp, plotted against V_p) is flat, with a note (s.flat, .gx-flat)
    to define a function Q(V_p) instead —; the user found the old re-run behaviour dangerous. guessPlot
    starts a new graph from the last function of one variable above (f(x) against x, ½…1½ × x's value) or a range
    result; otherwise sin(x). Help (graphs) and the Tips say so.
  - Right y axis section collapsed while unused (G.rightBox hidden, "Set it up anyway" link; opens when a curve uses it).
- Installers for 1.6.35 (earlier 1.6.33) built here: CalcGineer Setup 1.6.35.exe (wine, electron-builder --win nsis) and
  CalcGineer-1.6.35.flatpak (hand-made bundle as before: ~/ebuild for electron-builder, ~/fpk/app for the bundle). Not rebuilt: AppImage, rpm, portable/zip.
- 1.6.31 (graph inspector):
  - Title at the top in both views (.gx-title-sec, G.title). Titles (graph and axes) may hold {…}: a value from the sheet,
    {D}, {p_max = bar} (computePlot out.fill → drawPlot fillT; the on-graph title boxes show it filled unless focused).
  - Every section folds with its heading (foldSec(el, key, openByDefault), ▾/▸, remembered in prefs.gxSecs); the right
    y axis starts folded.
  - The x row: [From … to ▾ | Range ▾] then the variable, from, to (or the sheet's ranges) and the unit, all on one row
    (.gx-line flex, wraps only when narrow; data-k from/to/xvar). Range: From/to cleared and the curves are worked out at
    the range's own values (sweep(…, given) with rangeXs). Back to From … to: the ends in use are typed in with the unit;
    a formula of the x variable is then swept along From … to (not through the range's points).
  - Scale and limits on one row ([Linear ▾] limits … to …).
  - A range variable with units gives the axis its unit (xSample from the list's first value).
- 1.6.32:
  - Graph x row: small captions above the fields (against / values / from / to / unit; col() → .gx-col with .gx-cap).
  - Ranges with the unit only at the end: rangeTo__ gives start/end the step's unit (0 to 10 step 1 bar), or start the
    end's unit (0 to 10 bar); rangeIn__ likewise. A bracketed range times a unit, (0 to 10 step 1)·bar, is rewritten in
    rangeSyntax to rangeMul__(rangeTo__(…), 1 bar) (typeset as the bracketed range, then the unit). Tests in test.py (k_*).
  - Bug: typing in a typeset box next to a coloured unit was dropped (MathLive writes \cdot\textcolor{…}{mm} with no
    space, mlUncolor made it \cdotmm, fromLatex → null → the edit ignored). mlUncolor now keeps a space after a command.
    Affected graph boxes and any typeset field using mlUncolor. Regression test in test_typeset.py.
  - Plot with a range as x: points at the range's values joined by straight lines; help says so.
- 1.6.33 (curve look):
  - The coloured dot beside a curve (Basic, Advanced, measured data) is a button (lookBtn → .gx-look) that opens a panel
    under the row (.gx-lookpop, open state in G.lookOpen): colour, line (line/dashed/dotted/none → c.style), width
    (c.width, 1–4; default P.lineWidth) and markers (c.marker: dot ring x plus square tri diamond, MARKERS). Markers are
    drawn at the series' points (markerSvg), also in the legend and the dot itself. curveLook(c, isData, P) reads old
    styles 'points' / 'line+points' as no line / line plus dot; setLook rewrites them. More options no longer has the
    style select. Test in test_typeset.py.
- 1.6.34 (crash resistance, Ctrl+G in graphs, Space in powers):
  - Graph runaway loops fixed (the likely Win+Electron crash: memory used up): niceTicks bails on non-finite ends and
    spans lost in rounding (flat curve with float noise, e.g. σ/ε) and makes at most 200 ticks; log ticks need a > 0
    (a log limit of 0 looped for ever) and at most 60 decades; fixEnds/same() sanitise axis ends (swap, positive for log).
  - computePlot has a time budget (PLOT_BUDGET_MS 4 s, tooLong()): past it, it stops sampling and adds a 'slow' note.
    Adaptive refinement is off for a Range as x (worksheet tools: only the range's values; markers at real points).
    drawPlot is a try/catch wrapper around drawPlotRaw (a failure shows in the frame). Notes without a fix button allowed.
  - Engine size guards (guardSizes, math.import override): zeros/ones/random/identity/reshape/resize/kron/concat/range/diag
    ≤ MAX_ELEMS 1e6 elements; inv/det/lusolve/… ≤ 1500×1500; multiply ≤ 3e8 steps; M[i, j] := … ≤ 1e6 elements.
    (zeros(1e5,1e5) and identity(50000) used to crash the tab.)
  - evaluate(): each region's rendering in try/catch (regionFailed marks it); a 'calcgineer:calculating' mark around
    evaluateNow(). Global error/unhandledrejection after start: noted in window.__cgErrors, a flash at most every 15 s.
  - Autosave/recovery (when NO_STORE, the desktop default): recoverySoon() from save() writes all open docs + their
    images to 'calcgineer:recovery:v1' 1.5 s after a change; 'calcgineer:running' is set at start and removed with the
    copy on pagehide. Next start after an unclean exit: dlgRecover → Restore opens them in tabs "(restored)".
    'calcgineer:drawing-graph' ({x, y}) is set while a graph is computed/drawn: after a crash there, that graph gets
    plot._paused (placeholder with Draw it, handled on pointerdown; _paused isn't saved to files). A crash during
    calculation (mark left, no graph mark): calcPaused, showPausedSheet() shows the formulas as typed + #calcPausedBar.
  - Electron main: render-process-gone → dialog, reload (the page then offers the copy); 'unresponsive' → Wait / Stop
    and reload (forcefullyCrashRenderer, then reload); uncaughtException/unhandledRejection logged to startup-log.txt.
  - Ctrl+G in graph typeset boxes (mathInput keydown → mlCtrlG) and plain text boxes (ctrlGKey: titles, labels);
    Ctrl+Shift+G (greekListKey → openGreek; a typeset box via el._gkMf) in the same boxes.
  - Typeset editor: Space with the cursor in a superscript first steps out of it (moveAfterParent), then selects as
    from just after the power (32cm^3: cm^3, then 32 cm^3).
  - New suite test_robust.py (ticks, limits, Ctrl+G, recovery, paused graph/calculation).
- 1.6.35 (backups instead of a single autosaved copy):
  - The autosave is now backup and restore: backupSnap() of all open docs (+ their images) about once a minute while
    they change (first one 8 s after the first change; skipped if nothing changed), into 'calcgineer:backups:v1'
    (BK_MAX 12, BK_DAYS 14; pictures dropped first when storage is full). Also on pagehide. Kept across sessions,
    in every storage mode; Settings → Backups: on/off (prefs.backups), Restore a backup…, Delete the backups; Electron
    File → Restore a backup… (window.__cgBackups). dlgRecover lists them newest first; Restore opens a backup in new
    tabs "(backup hh:mm)", never over a file or an open document. window.__cgBackupNow for tests.
  - Running marks per window: 'calcgineer:runs:v1' = { RUN_ID: { beat, graph?, calc? } }, heartbeat every 20 s,
    removed on pagehide (pageshow re-adds). A crashed window = an entry whose beat is older than 150 s; two windows
    open at once no longer look like a crash. runMark() is hoisted (used by evaluate). After a crash the backups are
    offered only when documents aren't kept (NO_STORE, the desktop default); paused graph / paused calculation as before.
- 1.6.36 (graph export, grid):
  - Graph export: right-click a graph → Copy as a picture / Export as PNG… / SVG… / PDF…; graph inspector section
    "Export" (graphExportRow, folds, key 'export') with PNG / SVG / PDF / Copy. exportGraph(reg, fmt).
    graphExportHost() draws the graph again (drawPlot(plotView(P), el._plotData, W, H, {}), no edit extras) in an
    off-screen .region.graph with the white palette (autoPalette('#FFFFFF')). graphShapes(svg) reads it back as
    path/rect/circle/text items (computed colours resolved through a 1×1 canvas, gxRgba; transforms, nested-svg clip,
    tspans with baseline-shift). PNG: canvas at GX_PNG_SCALE 3 with the page's fonts. PDF: jsPDF, unit pt, page = graph
    size, vector paths, text in the embedded font GRAPH_FONT (src/graphfont.json via /*@graphfont.json@*/, ~280 KB;
    licence item "DejaVu Sans" added in licenses.py). SVG: the drawing with resolved colours as attributes, no classes or
    CSS variables, white background. Copy: ClipboardItem image/png (refused inside claude.ai → message). File name
    "<sheet name> - <graph title or graph>.<ext>". Test hooks window.__cgExportGraph(id, fmt), window.__cgGraphBlob(id, fmt).
    New suite test_export.py (writes test-out/graph.{svg,png,pdf} and an inspector screenshot to look at).
  - Medium grid is the default for new sheets (initial state, blankDoc, the NO_STORE start). Files without a spacing
    still open as wide.
  - help.html graphs topic: paragraph "Exporting a graph".
- 1.6.37 (startup screen, Text, suggestions):
  - Startup screen: #cgSplash (style #cgSplashCss in <head>, markup right after <body> between <!--cgSplash--> markers,
    __APPVER__/__BUILDDATE__ filled by build.py). Removed at the end of start-up (after __cgStarted): fades after at least
    2.5 s from window.__cgSplashAt (window.__cgSplashMin overrides; the tests set 0); pointer-events off at once. In Electron (window.cgNative) it's removed at once, because
    main.js shows its own startup window: app/splash.html (written by build.py from the same CSS and markup, fonts local,
    ?theme=…) in a frameless 460×340 window, shown at ready-to-show; the main window is created hidden and shown when the
    page reports __cgStarted (polled with executeJavaScript, ≥ 2.5 s from start; shown anyway after 20 s or if the page
    dies). The page's theme is written to prefs.json (theme) on reveal for the next startup window. Exam files and app
    copies carry #cgSplash too (it's in __CG_TOP) and remove it the same way.
  - Text (was "note"): " at the crosshair (startRegionAtCross) now creates the region with text '"' before startEdit, so
    the text editor mounts in both editors (the typeset box used to swallow " as \text{"} and lose the rest). The " stays
    out of sight (prefix), quotes inside are kept. While editing: .region.editing.note-r tinted (--txt-ed amber) with a
    ::after "Text" tag. User-facing "note" → "Text" in app strings and help.html (ids, classes, data-cg @note and the
    internal kind 'note' unchanged).
  - Suggestions: with Settings → Suggestions = default ('new'), the list opens by itself at a name with the sheet's
    variables and user functions that match (score: exact, starts with, a _part starts with, contains for 2+ letters) and
    up to 3 units after; Create parameter only when nothing on the sheet starts with it. Tab with nothing chosen takes the
    first entry that isn't Create (usugFirstPick); Enter with nothing chosen finishes the line; Esc closes. Ctrl+↓ = all.
  - New suite test_text.py: " in both editors (4 cases), the Text button, tint/tag, suggestions (list, Tab, Enter, Create),
    menu wording, startup screen appears and goes. test_typeset's suggestion check updated to the new default.
- After 1.6.37 (not released yet; goes into the next version): the startup screen stays at least 2.5 s (was 0.7 s), in the
  page and in the desktop program's startup window. Mention it in CHANGELOG.txt with the next version.
  Tests: test_robust.context(p, splash_wait=False) and the other suites' init scripts set window.__cgSplashMin = 0; only
  test_text's startup check uses the real 2.5 s. test_robust's crash tests now wait 3 s before killing the page: Chromium
  writes localStorage to disk in batches, so a page killed within ~1 s of a change could start again without it (same in
  1.6.35; a test timing issue, not an app bug), and it waits for the recovery dialog instead of a fixed 0.8 s.
- 1.6.38 (self-contained, safer):
  - Built in: math.js and KaTeX as plain inline scripts (#cgMath, #cgKatex, from .deps by build.py: /*@lib:mathjs@*/,
    /*@lib:katex@*/); MathLive, jsPDF, SheetJS gzipped + base64 in <script id="cgVendor" type="application/json">
    (/*@build:vendor@*/) with MathLive's KaTeX_* woff2 fonts (mlfonts). loadScript(url) → runVendor(name): unpacks
    with DecompressionStream, injects an inline <script>, checks the global; falls back to the CDN address if that
    fails. MathLive built in: addMathLiveFonts() registers the fonts with FontFace and fontsDirectory = null.
    Fonts: <style id="cgFonts"> (/*@build:fonts@*/) with Archivo (variable, latin + latin-ext) and JetBrains Mono
    400/500 (latin, latin-ext, greek) as data: URIs; no Google Fonts. Build markers with a colon are filled last.
    Copies and exam files keep #cgVendor, #cgMath, #cgKatex, #cgEngine (and #cgFonts in <head>). Electron: the page as
    is (no vendor/ folder, no __CG_VENDOR_MAP; webUrl() returns the address unchanged); fonts/ still written for
    splash.html. sw.js caches only the app's own files. File ~4.8 MB (math.js + KaTeX uncompressed ~0.95 MB).
  - SheetJS 0.20.3 is not on npm/jsDelivr: .deps/node_modules/xlsx must be unpacked from
    https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz (build.py asserts the version). licenses.py: all "Built in".
  - Line time limit (engine.js): LINE_LIMIT 5000 ms per line in evaluateSheet; tick() in bound() closures (integral
    with a formula, Sum/Prod, root, diff), integral(), solveSystem's eqSides, the ODE step loop. Once over, tick throws
    on every call (e.timeUp, solveShort) so inner catches can't go on; the line becomes {kind:'error', short:
    'took too long'} and its names are marked failed. Help: "Understand a calculation error" explains it.
  - test_engine.js (node, no browser): every help snippet (except CoolProp/tables) must evaluate without errors, and the
    numbers under "What to check" must be among its results (IGNORE per topic for settings-dependent values); plus a
    few written cases (units, solve block, time limit ≈ 5 s). test_offline.py: no network at all; libraries, fonts,
    SheetJS version/round trip, typeset editor with built-in fonts, an exam file made and opened offline.
  - Diagnostic log: every former empty catch in #cgApp is catch (e) { dbg(e); } (227); dbg keeps the last 200 in
    window.__cgLog (message, two stack frames, repeat count). About → Copy diagnostic log (diagnosticLog(): version,
    browser, __cgErrors, __cgLog); window.__cgDiagnosticLog for tests.
  - Undo: at most 300 steps and at most UNDO_BYTES (15e6 characters ≈ 30 MB) of snapshots.
- 1.6.39 (moving and typing):
  - ← / → at the very start / end of a formula: sideNeighbor(id, d) (same row: |Δy| < 2·GRID, nearest by x, skipping
    areas, page breaks, images, graphs) and goSideways (startEdit with caret 'start' when going right). Text editor in
    onEditKey (not for the typeset box's proxy: input._mlProxy); typeset box in its keydown (mf.position 0 / lastOffset).
  - (A worksheet-style '.' subscript, A.2 → A_2, was in 1.6.39 and removed again in 1.6.40 at the user's request.)
  - Space in the typeset editor: mlGroupBefore(mf) uses MathLive's model (mf._mathfield.model: at(), offsetOf(),
    leftSibling, parent, type) — safe because MathLive is built in at 0.109.2. A leftright/genfrac/surd (with any power)
    ending at the cursor is selected whole; with a selection, the × or + before it and the bracket/fraction/root before
    that are added. Otherwise the earlier word-by-word growth.
  - Empty subscript: engine symTex renders F_ as {F}_{\textcolor{ERR}{\square}}; a definition F_ := … returns a soft
    error ('empty subscript') with its value (still defined). texSafe() in the app: KaTeX with throwOnError; on a parse
    error an empty _ or ^ gets a red box; failing that a red underlined note — never LaTeX source on the sheet.
    typeset.js nameTex: F_ → F_{\placeholder{}} (read back as F_). Typeset '_' after a unit-coloured letter clears that
    letter's colour first (else MathLive gives the subscript the colour and it detaches); mlRecolor never colours F_.
  - test_moves.py covers all of these in both editors. test_robust's backup-restore step can time out when other suites
    run at the same time (fine alone).
- 1.6.40 (typeset fixes):
  - MathLive draws selections only when its font state is "ready": at start it checks that all 12 KaTeX_* families
    are in document.fonts, else (fontsDirectory null) the state is "not-loaded" and lo() never draws .ML__selection.
    addMathLiveFonts() now runs before the built-in MathLive is injected, and its regex takes digits (KaTeX_Size1-4 were
    missing, which also gave brackets the wrong shape).
  - mlUnwrapFence(mf, back): Backspace after ) or just inside (, Delete before ( or just inside ): the leftright atom
    is replaced by its body's LaTeX (MathLive model: at, offsetOf, leftSibling, body, parentBranch).
  - test_moves.py: selection shaded (.ML__selection with a background), the four bracket deletions.
- 1.6.41: typeset keydown: with a selection, ( or ) → mlTex('\\left(#@\\right)') (the text editor already did both).
- 1.6.42: typeset keydown: a selection and + − * → mlTex('\\left(#@op#?\\right)') (for * with a top-level + or − in the
  selection: \\left(\\left(#@\\right)\\cdot#?\\right)). Text editor applyToSelection: always '(' + sel + ' op )' (no longer
  without brackets when the whole part was selected). Note for tests: in the typeset editor Space selects, so units are
  typed without a space there (2mm).
- 1.6.43: mlSpaceStruct(mf), checked first on Space: a caret at the end of a power's base (d|^2) selects base + power;
  a selection covering a bracket's inside (first term from its start, ±1 offset, to inside the last term) selects the
  leftright atom itself. Then mlGroupBefore, then the older word/grow steps.
- 1.6.43 also: startup screen minimum 2 s (app.html __cgSplashMin default 2000, main.js reveal 2000 ms).
- 1.6.44:
  - mlUnwrapFence with an empty inside (or only \placeholder{}): MathLive can neither replace nor delete a selected empty
    leftright, so an 'x' is put inside first, the pair is unwrapped as usual, then deleteBackward removes the x.
  - .sheet-wrap no longer has overflow-x: auto (#main scrolls both ways): the inner scroller's bar sat out of sight at the
    paper's foot and the browser scrolled it to follow the caret near the edge, so the paper jumped.
  - While editing: --room (paper width − region x) set in mountEditor; .region.editing > .render > :not(.eq) gets
    max-width var(--room) and wraps. An input in the editing region adds class 'quiet' (hides those explanations) unless one
    is already showing; 700 ms after the last input 'quiet' goes. Stops the per-key blinking of "isn't defined yet".
- 1.6.52 one tab: Web Lock 'calcgineer-open:'+STORE held for the page's life (tabClaim, ifAvailable); if taken, askOthers()
  via BroadcastChannel (same name: who/here); no answer = this page's own lock before a reload: waited for (≤4 s).
  Not claimed → tabPassive (keepText, save(), writeBackup, storeBackups do nothing; startRecovery skipped) and
  #dlgTwice (modal, Esc blocked). #twHere posts 'takeover'; the tab in use stops editing, save(), saveDocs() (returns
  its promise now), writeBackup, goes passive, releases the lock, posts 'released' and shows the dialog ("now used in
  another tab"); the new tab reloads on 'released' (or after 2.5 s). Hooks: __cgTabPassive(). test_storage part 4.
- 1.6.51: engine isZeroLit(node) (0, −0, (0), 0.0): Given/find eqs carry zL/zR and use zeroLike(math, other side)
  (0 in its unit); odesolve residual is the other side alone. Graph Plot/axis typeset boxes: MathLive resets
  inlineShortcuts when mounted, so ownKeys() puts ML_SHORTCUTS back on mount/focusin/next frame (the sheet's editor
  already set them after mounting). test_engine EXTRA and test_typeset check both.
- 1.6.50: acceptUsug (typeset): in a subscript, moveAfterParent out, then select back the longest name ending there that
  matches name_sub (regex) and ends with what was typed; replaced whole. Ctrl+−: typeset keydown ctlSub/subKey (same as _,
  then moveToSubscript; in a subscript the comma / sub-subscript as _); text editor: onEditKey inserts _ (formula inputs).
  stopImmediatePropagation keeps the document's Ctrl+− zoom away while typing.
- 1.6.49: mlSpaceSelects returns 'wordIn' in a fraction's 'above'/'below' branch (collapsed or not, checked before the
  _wordSel 'word' case); mlSpaceWordIn: mlWordMove one name left, kept inside the part (extendToGroupStart/End); at the
  part's start the whole part, then mlSpaceGrow (the fraction). mlSpaceStruct: just after a power in a fraction part (d²|)
  → the name with its power. test_moves checks d², D²−d², π·D²−d², the fraction.
- 1.6.48 brackets round a fraction (supersedes 1.6.47's tidy change): a single pair round a lone fraction, (a/b), only
  keeps it together (fromLatex adds it after ·, etc.) and is not shown (tidy drops it in * + − and unary, as before 1.6.47);
  a bracket the user typed round a fraction is written doubled, ((a/b)) (fromLatex: frac token alone between open/close,
  not a function's brackets, not before ^ ! ' % ᵀ), and shown once (tidy: Paren(Paren(divide)) → one, also at the root).
  toLatex mirrors it: (a/b) → \frac without brackets, ((a/b)) → \left(\frac…\right), kept when followed by ^ ! ' % ‰ ᵀ [.
  wholeFrac(tex) in typeset.js. test_moves checks the round trips and the shown TeX.
- 1.6.48 zoom slider: #inZoom (sticky bottom of .inspector, margin-top:auto): #izOut, #izRange (50–200, step 5, snaps to
  100 within ±4), #izIn, #izLbl (→ 100 %); zooms about the middle of #main; applyZoom updates the label and slider.
- 1.6.47: engine tidy() no longer drops the brackets of a * (b / c) (they show as typed, like the typeset editor).
  typeset.js frac output: a numerator/denominator that is one whole bracket pair (wholeBracket) gets one more pair, so
  \frac{\left(X\right)}{4} → ((X))/4 (tidy removes one level at a divide: the typed bracket is shown). test_moves checks both.
- 1.6.46 IndexedDB: database 'calcgineer-data' v1, store 'kv', text values under 'docs', 'images', 'backups' (the CoolProp
  module stays in the 'calcgineer' db). DATA = { works, get, put, del } (works: null until the first transaction, then
  true/false). dataLoad (started at the top, after STORE) reads all three, raced with 2.5 s ({late:true}); the old start-up
  tail is now startSheet(fromDb), run from dataLoad.then (images merged into imageStore, backupsMem filled first).
  keepText(key, lsKey, txt, warn): IndexedDB put; localStorage too when txt.length < LS_ROOM (1e6), else the LS key is
  removed once IndexedDB has it; warn only if both fail. initDocs(fromDb) takes the newer of IDB/LS by savedAt (IDB on a
  tie), copies LS → IDB the first time, sets hadSaved when a kept doc has regions. save(): on a quota error writes the
  stripped state (DOC_ONLY removed) to STORE and warns only in exams or when DATA.works === false. saveImages also keeps
  images of the other open docs. Backups: backupsMem (readBackups filters it), loadBackups() merges IDB + LS + memory by
  .at, storeBackups(all) → IDB (LS key removed) or the old LS shrink logic; writeBackup updates memory at once and chains
  the store on backupChain; openBackups is async (reloads first). eraseKept/setKeep/Delete the backups clear IDB too
  (eraseKept waits ≤1.5 s before reload). pagehide flushes a pending saveDocs. Exams stay on localStorage only.
  Hooks: __cgBackupNow() returns the promise, __cgBackupList(), __cgDataWorks(). test_storage.py covers migration,
  a 7 MB sheet across a reload, backups in IDB, and IndexedDB blocked.
- 1.6.46 also: a single click on a formula (pointerup branch in the drag handler) places the cursor at the click:
  typeset via mf.getOffsetFromPoint(x, mid-height), text via textOffsetAt(input, x) (canvas measureText with the
  input's font); pastEnd (click right of the shown .render .eq) keeps the end. Tests that relied on "click = end" use
  T.to_end(pg). .fbar min-height 48px (its height with a formula), plus a ResizeObserver on #fbar that scrolls .main
  by any height change. test_storage.py's IndexedDB-blocked part retries up to 3 fresh browsers (a test-browser
  quirk: with IndexedDB monkey-patched away, a page's localStorage is now and then not connected to the browser's).
- 1.6.46 electron/main.js: createSplash(then) runs first in app.whenReady (after protocol.handle): splash BrowserWindow
  via loadFile(app/splash.html, {query:{theme}}), shown on ready-to-show or after 150 ms, then buildMenu() + createWindow().
  The 2 s minimum now counts from program start (t0 = T0). The log's first line is process.uptime() at main.js start
  ("before the program code"). Measured here (xvfb, dbus timeouts make "electron ready" slow): splash shown 0.8 s after
  ready, main window created 0.7 s after that.
- 1.6.45: Settings markup is unchanged; at start the .dlg-body children are grouped per <h4> into <section class="set-sec"
  data-sec="slug of the heading"> (inside the #setStoreSec / #setLockSec wrappers too). openSettings(only): 'page' sets
  #dlgSettings[data-only="page"] (CSS hides all but page and header-and-footer) and the title "Page setup"; closing resets.
  #pgMore calls openSettings('page'); the old btnSettings click body is openSettingsNow().


## Modules (1.6.55)
- A module file (.cgmod) is JSON { app, module, name, version, about, api: 1, code, css }. app.html: MODS, MOD_KINDS, modList
  (IndexedDB 'modules': 'mod:<id>' the file, 'mods' [{ id, on }]); loadModules() at start; loadModuleFile / pickModuleFile
  (Settings → Modules: #setModLoad, #setModList with on/off and Remove; a CoolProp file given there goes to the CoolProp loader).
- runModule: style element data-module (also copied into PDFs, which clone the page's styles), then new Function('CG', code)(modApi).
  CG = { api, appVersion, math, region(def), functions(obj) (math.import), num, esc, tex, nameHtml, flash }.
- region def: { kind, name, desc, width, create(), lines(data, id) → hidden engine lines (like tableLines: worked out just before
  the region, so what they define is usable below), render(data, { id, w, errors }) → HTML, inspector(data, box, { changed, rerender, id }),
  key(data, id) (what else the drawing depends on) }.
- A module region: { id, text: '', mod: kind, modName, data, w, x, y }. Touchpoints: pushTable (modLines → seq with modOf), render
  branch (renderModRegion; errors from its hidden lines, de-duplicated), blank/remove/edit checks (!reg.mod), inspector routing
  (renderModInspector), resize (width only), sheet text '!module kind w {json}', file save/open, F1 '@modules', Add list
  ('mod:'+kind → addModRegion). Without its module: a .mod-missing note. window.__cgModKinds() for tests.
- Beam module: src/modules/beam.js + beam.css → dist/calcgineer-beam.cgmod (build.py). beam__(id, what, k, L, nS, (t, x)…, nL,
  (t, x, x2, v, v2)…): SI conversion (plain numbers m, kN, kN/m, kNm), stiffness method with EI = 1 (Hermite elements, consistent
  loads for linear q: exact reactions for any supports), V/M by equilibrium from the left (up / clockwise shear / sagging positive),
  peaks where V = 0; SOL by region id for drawing, CACHE by numbers. Lines: bm__<id> := … ('ok'), R_<n><suf>, M_<n><suf> (fixed),
  V_max, M_max, x_Mmax, V(x), M(x) (names and suffix in the inspector). Drawing: beam, supports, loads, reactions, dimension line,
  V and M diagrams (M on the tension side by default), labels without overlap. test_modules.py.
