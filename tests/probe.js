// SPDX-License-Identifier: GPL-2.0-or-later
import Clutter from 'gi://Clutter';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import Shell from 'gi://Shell';
import St from 'gi://St';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

async function capture() {
    const before = global.stage.get_color_state();
    const pending = new Shell.Screenshot().screenshot_stage_to_content();
    if (global.stage.get_color_state() !== before)
        throw new Error('Stage color state leaked');
    const [content] = await pending;
    const image = await Shell.Screenshot.composite_to_stream(content.get_texture(),
        0, 100, 240, 1, 1, null, 0, 0, 1, Gio.MemoryOutputStream.new_resizable());
    const pixels = image.get_pixels();
    return [40, 120, 200].map(x => pixels[x * image.n_channels]);
}

export default class extends Extension {
    enable() {
        this._patches = [];
        const pq = Clutter.ColorStateParams.new(global.stage.get_context(),
            Clutter.Colorspace.BT2020, Clutter.TransferFunction.PQ);
        // SDR white, PQ reference white (~203 nits), and a dimmer PQ patch.
        for (const value of [255, 148, 115]) {
            const box = new St.Widget({
                x: this._patches.length * 80, y: 60, width: 80, height: 80,
                style: `background-color: rgb(${value},${value},${value});`,
            });
            if (value !== 255)
                box.set_color_state(pq);
            global.stage.add_child(box);
            this._patches.push(box);
        }
        this._timer = GLib.timeout_add(0, 2000, () => {
            this._timer = 0;
            this._test().catch(logError);
            return GLib.SOURCE_REMOVE;
        });
    }

    async _test() {
        const ext = Extension.lookupByUUID('sdr-capture@local');
        const on = await capture();
        ext.disable();
        const off = await capture();
        ext.enable();
        const again = await capture();
        const hdr = GLib.getenv('MUTTER_DEBUG_FORCE_HDR') === '1';
        const expected = hdr ? [255, 255, 142] : [255, 212, 118];
        const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) <= 2);
        const ok = near(on, expected) && near(off, [255, 212, 118]) &&
            on.join() === again.join();
        console.log('sdr-test', ok ? 'PASS' : 'FAIL', on.join(), off.join(), again.join());
    }

    disable() {
        if (this._timer)
            GLib.source_remove(this._timer);
        this._patches.forEach(box => box.destroy());
    }
}
