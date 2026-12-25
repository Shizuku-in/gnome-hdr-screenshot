// SPDX-License-Identifier: GPL-2.0-or-later
import GdkPixbuf from 'gi://GdkPixbuf';
import Gio from 'gi://Gio';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';
import Shell from 'gi://Shell';

import {compensate} from './compensate.js';

const DISPLAY_CONFIG = 'org.gnome.Mutter.DisplayConfig';
const BT2100 = 1;

async function singleHDR() {
    try {
        const state = await Gio.DBus.session.call(DISPLAY_CONFIG,
            '/org/gnome/Mutter/DisplayConfig', DISPLAY_CONFIG, 'GetCurrentState',
            null, null, Gio.DBusCallFlags.NONE, 1000, null);
        const [, monitors] = state.deepUnpack();
        return monitors.length === 1 &&
            monitors[0][2]['color-mode']?.unpack() === BT2100;
    } catch {
        return false;
    }
}

async function encodePNG(image) {
    const stream = Gio.MemoryOutputStream.new_resizable();
    await new Promise((resolve, reject) => {
        image.save_to_streamv_async(stream, 'png', [], [], null, (_, result) => {
            try {
                GdkPixbuf.Pixbuf.save_to_stream_finish(result);
                resolve();
            } catch (error) {
                reject(error);
            }
        });
    });
    stream.close(null);
    return stream.steal_as_bytes();
}

export default class extends Extension {
    enable() {
        const original = Shell.Screenshot.composite_to_stream;
        this._original = original;
        this._wrapper = async function (...args) {
            const stream = args.at(-1);
            if (!(stream instanceof Gio.MemoryOutputStream) ||
                stream.get_data_size() || !await singleHDR())
                return original.apply(this, args);

            // Keep Shell's PNG intact until the replacement is ready.
            const temp = Gio.MemoryOutputStream.new_resizable();
            args[args.length - 1] = temp;
            const image = await original.apply(this, args);
            temp.close(null);
            let bytes = temp.steal_as_bytes();
            let output = image;
            try {
                const fixed = compensate(image);
                if (fixed !== image) {
                    bytes = await encodePNG(fixed);
                    output = fixed;
                }
            } catch (error) {
                console.error(error);
            }
            stream.write_all(bytes.get_data(), null);
            return output;
        };
        Shell.Screenshot.composite_to_stream = this._wrapper;
    }

    disable() {
        if (Shell.Screenshot.composite_to_stream === this._wrapper)
            Shell.Screenshot.composite_to_stream = this._original;
    }
}
