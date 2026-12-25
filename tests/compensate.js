// SPDX-License-Identifier: GPL-2.0-or-later
import GdkPixbuf from 'gi://GdkPixbuf';
import GLib from 'gi://GLib';
import {compensate} from '../compensate.js';

function check(input, expected, alpha = false) {
    // Two rows, one pixel each. RGB rows include one padding byte.
    const image = GdkPixbuf.Pixbuf.new_from_bytes(new GLib.Bytes(Uint8Array.from(input)),
        GdkPixbuf.Colorspace.RGB, alpha, 8, 1, 2, 4);
    const output = compensate(image);
    if (output.get_pixels().join() !== expected.join())
        throw new Error(`Unexpected pixels: ${output.get_pixels()} for ${input}`);
    if (image.get_pixels().join() !== input.join())
        throw new Error('Modified the original image');
    if (compensate(output) !== output)
        throw new Error('Applied the correction twice');
}

check([0, 64, 128, 255, 212, 212, 212], [0, 77, 154, 255, 255, 255, 255]);
check([212, 212, 212, 255, 192, 128, 0, 42], [255, 255, 255, 255, 231, 154, 0, 42], true);
for (const pixels of [
    [212, 212, 212, 0, 0, 0, 213],
    [212, 211, 212, 0, 211, 212, 212],
    [255, 255, 255, 0, 0, 0, 0],
])
    check(pixels, pixels);
