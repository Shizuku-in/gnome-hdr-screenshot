// SPDX-License-Identifier: GPL-2.0-or-later
import Clutter from 'gi://Clutter';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

function captureTarget(context, sdr) {
    // GJS requires explicit primaries for new_full() on Mutter 50.
    const srgb = new Clutter.Primaries({
        r_x: 0.64, r_y: 0.33, g_x: 0.30, g_y: 0.60,
        b_x: 0.15, b_y: 0.06, w_x: 0.3127, w_y: 0.3290,
    });

    // Keep SDR white at full scale. A mastering maximum above reference
    // selects relative luminance mapping in Mutter 50's needs_tone_mapping().
    const {min, max, ref} = sdr.get_luminance();
    return Clutter.ColorStateParams.new_full(context, Clutter.Colorspace.SRGB,
        Clutter.TransferFunction.GAMMA22, srgb, -1, min, max, ref, ref * 1.5);
}

function singleHDR() {
    const views = global.stage.peek_stage_views();
    if (views?.length !== 1)
        return false;
    const lum = views[0].output_color_state?.get_luminance?.();
    // Mutter 50 uses the PQ signal range even on lower-peak panels.
    // Comparing only mastering_max to ref would also match dimmed SDR.
    return lum?.max >= 10000 && lum.mastering_max > lum.ref;
}

export default class extends Extension {
    enable() {
        const context = global.stage.get_context();
        this._sdr = Clutter.ColorStateParams.new(context,
            Clutter.Colorspace.SRGB, Clutter.TransferFunction.GAMMA22);
        this._target = captureTarget(context, this._sdr);
        this._restore = [
            this._wrap(Shell.Screenshot.prototype, 'screenshot_stage_to_content',
                () => global.stage),
            // Ignore clipped paints used by window animations.
            this._wrap(Meta.WindowActor.prototype, 'paint_to_content',
                (actor, clip) => clip == null ? actor : null),
        ];
    }

    _wrap(proto, name, getActor) {
        const original = proto[name];
        let owner = this;
        function wrapped(...args) {
            const actor = getActor(this, ...args);
            if (!owner || !actor || !singleHDR())
                return original.apply(this, args);

            const previous = actor.get_color_state();
            if (!previous.equals(owner._sdr))
                return original.apply(this, args);

            // Both GNOME 50 entry points paint synchronously, even though
            // Shell returns a Promise. Never await while the target is set.
            actor.freeze_notify();
            try {
                actor.set_color_state(owner._target);
                return original.apply(this, args);
            } finally {
                actor.set_color_state(previous);
                actor.thaw_notify();
            }
        }
        proto[name] = wrapped;
        return () => {
            // A later extension may still hold a reference to this wrapper.
            owner = null;
            if (proto[name] === wrapped)
                proto[name] = original;
        };
    }

    disable() {
        for (const restore of this._restore)
            restore();
        this._restore = null;
        this._target = null;
        this._sdr = null;
    }
}
