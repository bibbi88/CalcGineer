CalcGineer as a Flatpak
=======================

Build and install it on your own computer (Fedora Kinoite, or any Linux with Flatpak).
Everything needed is in this folder; the first build downloads the Flatpak runtimes
from Flathub (about 1 GB, once).

1. Open a terminal in this folder (Dolphin: right-click in the folder → Open Terminal Here).

2. Install the Flatpak builder (once):
     flatpak install -y flathub org.flatpak.Builder

3. Build and install CalcGineer:
     flatpak run org.flatpak.Builder --user --install --install-deps-from=flathub --force-clean build-dir io.github.calcgineer.CalcGineer.yml

4. Start it from the application menu (CalcGineer, under Education), or:
     flatpak run io.github.calcgineer.CalcGineer

After installing, .cgcl files open in CalcGineer with a double-click (if Dolphin asks,
choose CalcGineer and tick "Remember"). Saving and opening use the normal KDE file
dialog, so any folder can be used. Ctrl+S saves straight back to the same file.

Remove it again:   flatpak uninstall --user io.github.calcgineer.CalcGineer
Its data (documents, settings, formula library) is kept in ~/.var/app/io.github.calcgineer.CalcGineer/


Ready-made bundle (no building needed)
--------------------------------------
CalcGineer-<version>.flatpak is a ready-made Flatpak. Install it with a double-click
(Discover opens it), or in a terminal:
     flatpak install --user CalcGineer-1.6.31.flatpak
The first time, Flatpak also fetches the freedesktop runtime (25.08) from Flathub.
Start it from the application menu, or:   flatpak run io.github.calcgineer.CalcGineer
Update: install the newer .flatpak the same way.

That bundle is put together without the Electron base app, so it runs Electron with its own
sandbox switched off (--no-sandbox); the Flatpak sandbox is what protects the system. If it
doesn't start on some computer, build it from the recipe above instead (it adds zypak).

Make a single file to give to others (they install it with a double-click in Discover,
or: flatpak install --user calcgineer.flatpak):
     flatpak run org.flatpak.Builder --user --repo=repo --force-clean build-dir io.github.calcgineer.CalcGineer.yml
     flatpak build-bundle repo calcgineer.flatpak io.github.calcgineer.CalcGineer --runtime-repo=https://flathub.org/repo/flathub.flatpakrepo

New CalcGineer version
     In the electron folder: npm run dist:linux, then pack release/linux-unpacked as
     calcgineer/ into calcgineer-linux-x64.tar.gz here, raise the version in the
     .metainfo.xml, and build again (step 3).
