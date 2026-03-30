import { Box } from '../core/Box.js';

export class NoteBox extends Box {
    constructor(id, x, y) {
        super(id, 'Note', x, y);
        // Defaults if not set in createDOM (which runs before this)
        if (!this.noteName) this.noteName = "C";
        if (!this.octave) this.octave = 4;
        if (!this.durationPulses) this.durationPulses = 1;
        if (this.muted === undefined) this.muted = false;

        this.activeTimeouts = new Set();
    }

    setupPorts() {
        this.addInput('trigger');
        this.addOutput('note');
        this.addOutput('done');
    }

    createDOM() {
        // Pre-init defaults because super() calls this before constructor
        this.noteName = this.noteName || "C";
        this.octave = this.octave !== undefined ? this.octave : 4;
        this.durationPulses = this.durationPulses || 1;
        if (this.muted === undefined) this.muted = false;

        const el = super.createDOM();

        const controls = document.createElement('div');
        controls.style.padding = '5px';
        controls.style.display = 'flex';
        controls.style.flexDirection = 'column';
        controls.style.gap = '5px';

        // Mute Checkbox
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

        // Note Select
        const noteRow = document.createElement('div');
        noteRow.style.display = 'flex';
        noteRow.style.gap = '5px';

        const notes = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

        // Spinner Container
        const noteSpinner = document.createElement('div');
        noteSpinner.style.display = 'flex';
        noteSpinner.style.alignItems = 'center';
        noteSpinner.style.background = '#222';
        noteSpinner.style.border = '1px solid #444';
        noteSpinner.style.borderRadius = '3px';

        // Prev Button
        const prevBtn = document.createElement('button');
        prevBtn.innerText = '‹';
        prevBtn.style.background = 'none';
        prevBtn.style.border = 'none';
        prevBtn.style.color = '#fff';
        prevBtn.style.cursor = 'pointer';
        prevBtn.style.padding = '0 5px';
        prevBtn.onclick = () => {
            let idx = notes.indexOf(this.noteName);
            if (idx === -1) idx = 0;
            idx = (idx - 1 + notes.length) % notes.length;
            this.noteName = notes[idx];
            noteLabel.innerText = this.noteName;
        };

        // Output Label
        const noteLabel = document.createElement('span');
        noteLabel.innerText = this.noteName;
        noteLabel.style.width = '25px';
        noteLabel.style.textAlign = 'center';
        noteLabel.style.fontSize = '12px';
        noteLabel.style.userSelect = 'none';

        // Next Button
        const nextBtn = document.createElement('button');
        nextBtn.innerText = '›';
        nextBtn.style.background = 'none';
        nextBtn.style.border = 'none';
        nextBtn.style.color = '#fff';
        nextBtn.style.cursor = 'pointer';
        nextBtn.style.padding = '0 5px';
        nextBtn.onclick = () => {
            let idx = notes.indexOf(this.noteName);
            if (idx === -1) idx = 0;
            idx = (idx + 1) % notes.length;
            this.noteName = notes[idx];
            noteLabel.innerText = this.noteName;
        };

        noteSpinner.appendChild(prevBtn);
        noteSpinner.appendChild(noteLabel);
        noteSpinner.appendChild(nextBtn);

        const octIn = document.createElement('input');
        octIn.type = 'number';
        octIn.min = 0;
        octIn.max = 8;
        octIn.value = this.octave;
        octIn.style.width = '40px';
        octIn.onchange = (e) => this.octave = parseInt(e.target.value);

        noteRow.appendChild(noteSpinner);
        noteRow.appendChild(octIn);

        // Duration Input
        const durRow = document.createElement('div');
        durRow.innerHTML = '<span style="font-size:10px; color:#aaa">Dur (pulses):</span> ';
        const durIn = document.createElement('input');
        durIn.type = 'number';
        durIn.min = 0.1;
        durIn.max = 16;
        durIn.step = 0.1;
        durIn.value = this.durationPulses;
        durIn.style.width = '50px';
        durIn.onchange = (e) => this.durationPulses = parseFloat(e.target.value);
        durRow.appendChild(durIn);

        controls.appendChild(muteRow);
        controls.appendChild(noteRow);
        controls.appendChild(durRow);

        this.bodyElement.appendChild(controls);

        this.ui = { noteLabel, octIn, durIn, muteCheck };

        return el;
    }

    updateUI() {
        if (this.ui) {
            this.ui.noteLabel.innerText = this.noteName;
            this.ui.octIn.value = this.octave;
            this.ui.durIn.value = this.durationPulses;
            this.ui.muteCheck.checked = this.muted;
        }
    }

    onEvent(portName, payload) {
        super.onEvent(portName, payload);

        if (portName === 'trigger') {
            if (this.muted) return; // Ignore if muted

            const baseDuration = payload.duration !== undefined ? payload.duration : 500;
            const totalDuration = baseDuration * this.durationPulses;
            const fullNote = `${this.noteName}${this.octave}`;

            const noteObj = {
                pitch: fullNote,
                duration: totalDuration,
                velocity: 0.8
            };

            this.send('note', noteObj);
            this.pulseVisual();

            // Schedule Done
            // We pass baseDuration so the next block knows the "beat" length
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

    start() {
        // No specific state reset logic needed for pure event-driven,
        // but we might want to clear timeouts if "re-starting"?
        // Usually stop() is called before start().
    }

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
                noteName: this.noteName,
                octave: this.octave,
                durationPulses: this.durationPulses,
                muted: this.muted
            }
        };
    }
}
