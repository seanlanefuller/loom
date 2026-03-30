import { Box } from '../core/Box.js';
import { transposeNote } from '../utils/MusicUtils.js';

export class ShiftBox extends Box {
    constructor(id, x, y) {
        super(id, 'Shift', x, y);
        this.semitones = 0;
        this.delayPulses = 0;

        this.activeTimeouts = new Set();
    }

    setupPorts() {
        this.addInput('in');
        this.addInput('clock'); // Kept for compatibility, but timing is driven by 'in' duration
        this.addOutput('note');
        this.addOutput('done');
    }

    createDOM() {
        // Defaults
        this.semitones = this.semitones || 0;
        this.delayPulses = (this.delayPulses !== undefined) ? this.delayPulses : 0;

        const el = super.createDOM();
        const controls = document.createElement('div');
        controls.style.padding = '5px';
        controls.style.display = 'flex';
        controls.style.flexDirection = 'column';
        controls.style.gap = '5px';

        // Shift Control
        const shiftRow = document.createElement('div');
        shiftRow.innerHTML = '<span style="font-size:10px; color:#aaa">Shift:</span> ';
        const shiftIn = document.createElement('input');
        shiftIn.type = 'number';
        shiftIn.value = this.semitones;
        shiftIn.style.width = '40px';
        shiftIn.onchange = (e) => this.semitones = parseInt(e.target.value);
        shiftRow.appendChild(shiftIn);

        // Delay Control
        const delayRow = document.createElement('div');
        delayRow.innerHTML = '<span style="font-size:10px; color:#aaa">Delay:</span> ';

        const delayIn = document.createElement('input');
        delayIn.type = 'number';
        delayIn.min = 0;
        delayIn.max = 16;
        delayIn.step = 0.1;
        delayIn.value = this.delayPulses;
        delayIn.style.width = '50px';
        delayIn.onchange = (e) => this.delayPulses = parseFloat(e.target.value);

        delayRow.appendChild(delayIn);

        this.ui = { shiftIn, delayIn };

        controls.appendChild(shiftRow);
        controls.appendChild(delayRow);
        this.bodyElement.appendChild(controls);

        return el;
    }

    updateUI() {
        if (this.ui) {
            this.ui.shiftIn.value = this.semitones;
            this.ui.delayIn.value = this.delayPulses;
        }
    }

    onEvent(portName, payload) {
        super.onEvent(portName, payload);

        if (portName === 'clock') {
            this.flashPort('clock', 'input');
            // Clock is no longer the strict driver for delay, 
            // but we acknowledge it.
        } else if (portName === 'in') {
            // Signal Input
            const newPayload = { ...payload };

            // 1. Transpose Logic (if it's a note)
            if (this.semitones !== 0 && newPayload.pitch) {
                if (typeof newPayload.pitch === 'number') {
                    // Transpose Frequency
                    const ratio = Math.pow(2, this.semitones / 12);
                    newPayload.pitch = newPayload.pitch * ratio;
                } else {
                    // Transpose Note Name
                    const drums = ["Kick", "Snare", "HiHat Closed", "HiHat Open", "Tom", "Woodblock"];
                    if (!drums.includes(newPayload.pitch)) {
                        newPayload.pitch = transposeNote(newPayload.pitch, this.semitones);
                    }
                }
            }

            // 2. Delay Logic
            if (this.delayPulses > 0) {
                const baseDuration = payload.duration !== undefined ? payload.duration : 500;
                const delayMs = baseDuration * this.delayPulses;

                const timeoutId = setTimeout(() => {
                    this.emitOutput(newPayload);
                    this.activeTimeouts.delete(timeoutId);
                }, delayMs);
                this.activeTimeouts.add(timeoutId);

            } else {
                // Immediate release
                this.emitOutput(newPayload);
            }
        }
    }

    emitOutput(payload) {
        if (payload.pitch) {
            this.send('note', payload);
        }
        this.send('done', { type: 'done', time: Date.now() });
    }

    stop() {
        this.activeTimeouts.forEach(id => clearTimeout(id));
        this.activeTimeouts.clear();
    }

    serialize() {
        return {
            ...super.serialize(),
            params: {
                semitones: this.semitones,
                delayPulses: this.delayPulses
            }
        };
    }
}
