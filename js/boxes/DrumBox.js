import { Box } from '../core/Box.js';

export class DrumBox extends Box {
    constructor(id, x, y) {
        super(id, 'Drum', x, y);
        // Defaults
        if (!this.instrument) this.instrument = "Kick";
        if (!this.durationPulses) this.durationPulses = 1;
        if (this.muted === undefined) this.muted = false;

        this.activeTimeouts = new Set();
        // this.instruments is needed in createDOM, which runs BEFORE this constructor finishes
    }

    setupPorts() {
        this.addInput('trigger');
        this.addOutput('note');
        this.addOutput('done');
    }

    createDOM() {
        // Pre-init defaults
        this.instrument = this.instrument || "Kick";
        this.durationPulses = this.durationPulses || 1;
        this.noteName = this.noteName || "C";
        this.octave = this.octave !== undefined ? this.octave : 3;
        if (this.muted === undefined) this.muted = false;

        const el = super.createDOM();

        const controls = document.createElement('div');
        controls.style.padding = '5px';
        controls.style.display = 'flex';
        controls.style.flexDirection = 'column';
        controls.style.gap = '5px';

        // Mute
        const muteRow = document.createElement('div');
        muteRow.style.display = 'flex';
        muteRow.style.alignItems = 'center';
        muteRow.style.gap = '5px';
        const muteCheck = document.createElement('input');
        muteCheck.type = 'checkbox';
        muteCheck.checked = this.muted;
        muteCheck.onchange = (e) => this.muted = e.target.checked;
        const muteLabel = document.createElement('span');
        muteLabel.innerText = "Mute";
        muteLabel.style.fontSize = "10px";
        muteRow.appendChild(muteCheck);
        muteRow.appendChild(muteLabel);

        // Instrument Select
        const instRow = document.createElement('div'); // Keep original structure for instRow
        instRow.style.display = 'flex'; // Keep original structure for instRow

        const instruments = ["Kick", "Snare", "Snare Roll", "Crash", "HiHat Closed", "HiHat Open", "Clap", "Tom", "Woodblock", "Timpani"]; // Updated instruments list
        const instSel = document.createElement('select');
        instSel.style.width = '100%'; // Keep original style
        instruments.forEach(inst => {
            const opt = document.createElement('option');
            opt.value = inst;
            opt.innerText = inst;
            if (inst === this.instrument) opt.selected = true;
            instSel.appendChild(opt);
        });
        instSel.onchange = (e) => this.instrument = e.target.value;
        instRow.appendChild(instSel); // Keep original structure for instRow

        // Duration Input
        const durRow = document.createElement('div');
        durRow.innerHTML = '<span style="font-size:10px; color:#aaa">Dur (pulses):</span> '; // Updated label
        const durIn = document.createElement('input');
        durIn.type = 'number';
        durIn.min = 0.1;
        durIn.max = 16;
        durIn.step = 0.1;
        durIn.value = this.durationPulses;
        durIn.style.width = '50px';
        durIn.onchange = (e) => this.durationPulses = parseFloat(e.target.value);
        durRow.appendChild(durIn);

        this.ui = { instSel, durIn, muteCheck }; // Added muteCheck to ui

        controls.appendChild(muteRow); // Added muteRow
        controls.appendChild(instRow); // Keep original structure for instRow

        // Timpani Tuner (Hidden by default)
        const tuneRow = document.createElement('div');
        tuneRow.style.display = 'none'; // Hidden unless Timpani
        tuneRow.style.gap = '5px';
        tuneRow.style.marginTop = '2px';

        // Note Spinner
        const notes = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
        const noteSpinner = document.createElement('div');
        noteSpinner.style.display = 'flex';
        noteSpinner.style.alignItems = 'center';
        noteSpinner.style.background = '#222';
        noteSpinner.style.border = '1px solid #444';
        noteSpinner.style.borderRadius = '3px';

        const prevBtn = document.createElement('button');
        prevBtn.innerText = '‹';
        prevBtn.style.background = 'none';
        prevBtn.style.border = 'none';
        prevBtn.style.color = '#fff';
        prevBtn.style.cursor = 'pointer';
        prevBtn.style.padding = '0 3px';

        const noteLabel = document.createElement('span');
        noteLabel.innerText = this.noteName || "C";
        noteLabel.style.width = '20px';
        noteLabel.style.textAlign = 'center';
        noteLabel.style.fontSize = '12px';

        const nextBtn = document.createElement('button');
        nextBtn.innerText = '›';
        nextBtn.style.background = 'none';
        nextBtn.style.border = 'none';
        nextBtn.style.color = '#fff';
        nextBtn.style.cursor = 'pointer';
        nextBtn.style.padding = '0 3px';

        prevBtn.onclick = () => {
            let idx = notes.indexOf(this.noteName || "C");
            if (idx === -1) idx = 0;
            idx = (idx - 1 + notes.length) % notes.length;
            this.noteName = notes[idx];
            noteLabel.innerText = this.noteName;
        };
        nextBtn.onclick = () => {
            let idx = notes.indexOf(this.noteName || "C");
            if (idx === -1) idx = 0;
            idx = (idx + 1) % notes.length;
            this.noteName = notes[idx];
            noteLabel.innerText = this.noteName;
        };

        noteSpinner.appendChild(prevBtn);
        noteSpinner.appendChild(noteLabel);
        noteSpinner.appendChild(nextBtn);

        // Octave Input
        const octIn = document.createElement('input');
        octIn.type = 'number';
        octIn.min = 0;
        octIn.max = 8;
        octIn.value = this.octave !== undefined ? this.octave : 3;
        octIn.style.width = '35px';
        octIn.style.background = '#222';
        octIn.style.color = '#fff';
        octIn.style.border = '1px solid #444';
        octIn.onchange = (e) => this.octave = parseInt(e.target.value);

        tuneRow.appendChild(noteSpinner);
        tuneRow.appendChild(octIn);

        controls.appendChild(tuneRow);

        controls.appendChild(durRow);

        // Update Visibility on Instrument Change
        instSel.onchange = (e) => {
            this.instrument = e.target.value;
            this.updateUIVisibility();
        };

        this.ui = { instSel, durIn, muteCheck, tuneRow, noteLabel, octIn };
        this.bodyElement.appendChild(controls);
        return el;
    }

    updateUIVisibility() {
        if (this.ui && this.ui.tuneRow) {
            this.ui.tuneRow.style.display = (this.instrument === 'Timpani') ? 'flex' : 'none';
        }
    }

    updateUI() {
        if (this.ui) {
            this.ui.instSel.value = this.instrument;
            this.ui.durIn.value = this.durationPulses;
            this.ui.muteCheck.checked = this.muted;
            this.ui.noteLabel.innerText = this.noteName || "C";
            this.ui.octIn.value = this.octave !== undefined ? this.octave : 3;
            this.updateUIVisibility();
        }
    }

    onEvent(portName, payload) {
        super.onEvent(portName, payload);

        if (portName === 'trigger') {
            if (this.muted) return;

            const baseDuration = payload.duration !== undefined ? payload.duration : 500;
            const totalDuration = baseDuration * this.durationPulses;

            // Emitting Note Event
            const drumPayload = {
                pitch: this.instrument,
                duration: totalDuration, // Use calculated duration
                type: 'drum'
            };

            if (this.instrument === 'Timpani') {
                drumPayload.params = {
                    tuning: `${this.noteName}${this.octave}`
                };
            }

            this.send('note', drumPayload);

            this.pulseVisual();

            // Schedule Done
            const timeoutId = setTimeout(() => {
                this.send('done', {
                    type: 'done',
                    time: Date.now(),
                    duration: baseDuration
                });
                this.activeTimeouts.delete(timeoutId);
            }, totalDuration);

            this.activeTimeouts.add(timeoutId);
        }
    }

    start() { }

    stop() {
        this.activeTimeouts.forEach(id => clearTimeout(id));
        this.activeTimeouts.clear();
    }

    pulseVisual() {
        this.element.style.borderColor = '#fff';
        setTimeout(() => {
            this.element.style.borderColor = '';
        }, 100);
    }

    serialize() {
        return {
            ...super.serialize(),
            params: {
                instrument: this.instrument,
                durationPulses: this.durationPulses,
                muted: this.muted,
                noteName: this.noteName, // Save Tuning
                octave: this.octave
            }
        };
    }

    dispose() {
        this.stop(); // Ensure timeouts are cleared
    }
}
