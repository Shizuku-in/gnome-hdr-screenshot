// SPDX-License-Identifier: GPL-2.0-or-later
import GdkPixbuf from 'gi://GdkPixbuf';
import GLib from 'gi://GLib';

const WHITE = 212;
const scale = Uint8Array.from({length: WHITE + 1}, (_, i) => Math.round(i * 255 / WHITE));

export function compensate(image) {
    const {width, height, rowstride, n_channels: step} = image;
    if (image.bits_per_sample !== 8 || ![3, 4].includes(step))
        return image;

    // GJS returns a copy. Discard it if a later pixel rules out correction.
    const data = image.get_pixels();
    let foundWhite = false;
    for (let y = 0; y < height; y++) {
        const end = y * rowstride + width * step;
        for (let i = y * rowstride; i < end; i += step) {
            const r = data[i], g = data[i + 1], b = data[i + 2];
            if (r > WHITE || g > WHITE || b > WHITE)
                return image;
            if (r === WHITE && g === WHITE && b === WHITE)
                foundWhite = true;
            data[i] = scale[r];
            data[i + 1] = scale[g];
            data[i + 2] = scale[b];
        }
    }

    if (!foundWhite)
        return image;
    return GdkPixbuf.Pixbuf.new_from_bytes(new GLib.Bytes(data), image.colorspace,
        image.has_alpha, 8, width, height, rowstride);
}
