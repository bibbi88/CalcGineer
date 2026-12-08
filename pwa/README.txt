CalcGineer – installable version (PWA)
======================================

This folder is CalcGineer as an installable web app. It must be opened from a web
address (http://localhost or https://...), not by double-clicking index.html.

1) Quick test on your own computer (needs Python, which most engineering computers have)
   - Unzip the folder, open a terminal / command prompt in it and run:
         python -m http.server 8000
     (on some Windows computers: py -m http.server 8000)
   - Open Chrome or Edge at  http://localhost:8000
   - Install: the install icon at the right end of the address bar
     (or the ⋮ menu → Cast, save and share → Install CalcGineer… / Edge: Apps → Install).
   - CalcGineer now has its own window and a start-menu / desktop icon.
     It keeps working when the terminal is closed only after it has been opened once
     with the server running (the offline copy is made then). For daily use, step 2 is better.

2) Real use: GitHub Pages (free, https)
   - On github.com: New repository, e.g. "calcgineer", Public.
   - "Add file" → "Upload files": drag in everything in this folder (not the folder itself).
   - Settings → Pages → Source: "Deploy from a branch", Branch: main, folder: / (root) → Save.
   - After a minute the address is  https://<your-user>.github.io/calcgineer/
     Open it in Chrome or Edge and install it as above. Share the address (e.g. in Moodle).
   - To update: upload the new files over the old ones. The installed app picks up
     the new version the next time it starts (or the one after).

What the installed version does
   - Save asks where to save the first time; after that Ctrl+S saves straight back to the
     same file. Ctrl+Shift+S (or Shift+click on Save) = Save as.
   - Open uses the normal file dialog, and the file can then be saved back with Ctrl+S.
   - Double-clicking a .cgcl file can open it in CalcGineer (Windows/macOS ask once which app to use).
   - CoolProp is loaded from calcgineer-coolprop.cgmod in this folder automatically.
   - Works offline after the first start.

The single calcgineer.html file is still the one to use for exams (Safe Exam Browser) and
for opening straight from disk.
