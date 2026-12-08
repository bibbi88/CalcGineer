CalcGineer – desktop program (Electron)
=======================================

You need Node.js (https://nodejs.org, the LTS version) once, to build the program.

Try it
  1. Open a terminal / command prompt in this folder.
  2. npm install        (downloads Electron, a few minutes the first time)
  3. npm start          (CalcGineer opens in its own window)

Make an installer
  npm run dist:win      -> release/CalcGineer Setup 1.0.0.exe   (installer)
                           release/CalcGineer 1.0.0.exe         (portable, no install)
  npm run dist:mac      -> release/CalcGineer-1.0.0.dmg          (build on a Mac)
  npm run dist:linux    -> release/CalcGineer-1.0.0.AppImage
  Build the Mac one on a Mac. The Windows one builds on Windows, or on Linux with Wine
  installed including 32-bit support (Fedora: sudo dnf install wine, in a toolbox on Kinoite).
  The .exe files are not code-signed, so Windows warns about an unknown publisher the first time.
  The installer registers .cgcl files, so double-clicking a sheet opens CalcGineer.

Updating to a new CalcGineer
  Replace the files in app/ (index.html, calcgineer-coolprop.cgmod, vendor/) with the new ones,
  raise "version" in package.json, and build again.

What's different from the browser version
  - Its own window and menu (File, Edit, View, Help); works without internet.
  - Save asks where the first time; then Ctrl+S saves straight back to the same file.
    Ctrl+Shift+S or File → Save as… saves to a new file.
  - CoolProp is built in (app/calcgineer-coolprop.cgmod is read automatically).
  - Its documents, settings and formula library are kept by the program itself
    (separately from your browser's copy). Export the library to move it over.
  - Exams still use the single calcgineer.html file in Safe Exam Browser.
