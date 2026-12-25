# GNOME HDR Screenshot

A GNOME Shell 50 workaround for [dim screenshots with HDR enabled](https://gitlab.gnome.org/GNOME/gnome-shell/-/issues/9452).
It covers screen, area and window captures on a single HDR output.

## Install

From the repository root, run

```sh
gnome-extensions pack --force --extra-source=LICENSE .
gnome-extensions install --force sdr-capture@local.shell-extension.zip
```

Log out and back in, then run `gnome-extensions enable sdr-capture@local`.
To remove it, run `gnome-extensions uninstall sdr-capture@local`.

## How it works

Mutter 50 reserves highlight headroom when converting PQ surfaces to SDR.
During capture the extension temporarily changes the stage or window's
target color state to select relative luminance mapping. Mutter maps each
surface before blending, so SDR white stays white even alongside PQ content.
Shell still handles the cursor, clipboard and PNG encoding.

The target is restored synchronously. This depends on GNOME 50 internals,
including the window paint method also available to other extensions.
SDR outputs and multiple stage views are skipped. Genuine HDR highlights
above reference white may clip in the SDR PNG.

## Test

Run `bash tests/run.sh` on GNOME 50 with a working headless renderer.
It starts isolated SDR and forced-HDR sessions and measures synthetic SDR
and PQ patches before and after toggling the extension.

[GPL-2.0-or-later](LICENSE)
