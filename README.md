# GNOME HDR Screenshot

A GNOME Shell 50 extension for dim screenshots on a single HDR display.
It adjusts PNGs saved or copied by the built-in screenshot tool while leaving
display settings and applications alone. See [GNOME Shell #9452](https://gitlab.gnome.org/GNOME/gnome-shell/-/issues/9452).

## Install from source

With GNOME Shell 50 and `gnome-extensions` installed, run these commands
from the repository root.

```sh
gnome-extensions pack --extra-source=compensate.js --extra-source=LICENSE .
gnome-extensions install --force sdr-capture@local.shell-extension.zip
```

Log out and back in, then run `gnome-extensions enable sdr-capture@local`.
To remove it, run `gnome-extensions uninstall sdr-capture@local`.

## When it helps

Try capturing a white page with HDR enabled. If the PNG shows white as
`#D4D4D4`, this workaround may help. It scales RGB values by 255/212 and
preserves alpha. It runs only when Mutter reports one HDR monitor, the
capture contains an exact `#D4D4D4` pixel, and no RGB channel exceeds 212.

This heuristic can brighten intentional grays and skip dark scenes or
captures with brighter highlights. It cannot recover clipped detail.
Processing stays in memory. The extension wraps a private Shell API and
may need updates for future GNOME versions.

## Test

Run `gjs -m tests/compensate.js` to check RGB and RGBA correction, row padding,
and cases where the image should stay unchanged.

## License

[GPL-2.0-or-later](LICENSE)
