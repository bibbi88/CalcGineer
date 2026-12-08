# CalcGineer

A worksheet-style engineering calculator that runs in the browser: one self-contained HTML file
(`dist/calcgineer.html`), plus desktop programs for Windows and Linux (Flatpak).

**Try it now in the browser:** **https://bibbi88.github.io/CalcGineer/**. Nothing to download. In Chrome or Edge,
click the install icon in the address bar to install it as an app: it gets its own window and works offline.
It updates itself with each release.

## Download

The latest installers and the web page are under [**Releases**](https://github.com/bibbi88/CalcGineer/releases/latest):

| File | What it is |
|---|---|
| `CalcGineer-Setup-x.y.z.exe` | Windows installer (updates itself) |
| `CalcGineer-x.y.z-Portable.exe` | Windows, runs without installing (tells you about new versions) |
| `CalcGineer-x.y.z-x86_64.AppImage` | Linux, runs without installing (updates itself): make it executable and start it |
| `CalcGineer-x.y.z.flatpak` | Linux: `flatpak install --user CalcGineer-x.y.z.flatpak` (tells you about new versions) |
| `calcgineer.html` | The web version: open it in Chrome, Edge or Firefox |
| `*.cgmod` | Modules (CoolProp, beams, gears, machine elements) |
| `CalcGineer-x.y.z.zip` | All of the above, with examples and formula libraries |
| `latest.yml`, `latest-linux.yml`, `*.blockmap` | Used by the automatic updates |

## CalcGineer Dev (test builds)

Every push to the `dev` branch builds **CalcGineer Dev** for Windows and Linux, published as a prerelease
(`CalcGineer-Dev-Setup-x.y.z-dev.n.exe`, `CalcGineer-Dev-x.y.z-dev.n.flatpak` and `calcgineer-dev.html`, under
Releases). The Flatpak installs beside the normal CalcGineer Flatpak (`flatpak install --user CalcGineer-Dev-….flatpak`). It installs beside the normal CalcGineer with its own
name, folder, Start-menu entry and data, shows DEV beside the logo, and updates itself to newer dev builds. The
normal CalcGineer never sees these prereleases. The newest 3 dev builds are kept.

## Building

```sh
sh ci/install-deps.sh     # libraries into .deps/ (once)
python3 build.py          # → dist/calcgineer.html, modules, dist/electron
python3 test.py           # smoke test (needs: pip install playwright && playwright install chromium)
```

More in [HANDOFF.md](HANDOFF.md).

## Making a release

Releases are built by GitHub Actions (`.github/workflows/release.yml`). Raise the version in
`electron/package.json` (and the help, metainfo and CHANGELOG, see HANDOFF.md) and push to main: when the version
has no release yet, the workflow builds the web page, the Windows installer and portable, the AppImage and the
Flatpak, tags the commit `v<version>` and publishes them as a Release with that version's notes from CHANGELOG.txt
(the installed programs update from it). Actions → *Build and release* → *Run workflow* builds by hand: tick
*publish* for a release, leave it off for a trial build (the files appear as downloads on the run's page).
