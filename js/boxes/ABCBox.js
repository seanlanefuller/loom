import { Box } from '../core/Box.js';
import { ABCParser } from '../utils/ABCParser.js';

export class ABCBox extends Box {
    constructor(id, x, y) {
        super(id, 'Glyph', x, y);
        this.abcString = "C D E F | G2 z G2";
        if (this.muted === undefined) this.muted = false;
        this.activeTimeouts = new Set();
    }

    setupPorts() {
        this.addInput('trigger');
        this.addOutput('note');
        this.addOutput('done');
    }

    createDOM() {
        this.abcString = this.abcString || "C D E F | G2 z G2";
        if (this.muted === undefined) this.muted = false;

        const el = super.createDOM();

        const controls = document.createElement('div');
        controls.style.padding = '5px';

        // Mute
        const muteRow = document.createElement('div');
        muteRow.style.display = 'flex';
        muteRow.style.alignItems = 'center';
        muteRow.style.gap = '5px';
        muteRow.style.marginBottom = '4px';
        const muteCheck = document.createElement('input');
        muteCheck.type = 'checkbox';
        muteCheck.checked = this.muted;
        muteCheck.onchange = (e) => this.muted = e.target.checked;
        const muteLabel = document.createElement('span');
        muteLabel.innerText = "Mute";
        muteLabel.style.fontSize = "10px";
        muteRow.appendChild(muteCheck);
        muteRow.appendChild(muteLabel);

        const label = document.createElement('div');
        label.style.display = 'flex';
        label.style.justifyContent = 'space-between';
        label.style.alignItems = 'center';
        label.style.fontSize = '10px';
        label.style.color = '#aaa';
        label.style.marginBottom = '2px';

        const labelText = document.createElement('span');
        labelText.innerText = 'ABC Notation:';

        const helpBtn = document.createElement('span');
        helpBtn.innerText = '(?)';
        helpBtn.style.cursor = 'pointer';
        helpBtn.style.color = '#66aaff';
        helpBtn.title = 'Click for syntax help';
        helpBtn.onclick = () => alert("ABC Syntax Guide:\n\nNotes: C D E F G A B\nSharps: ^C  Flats: _B\nOctaves: c (up) C, (down)\nLengths: C2 (double) C/2 (half)\nRests: z\nBars: |");

        label.appendChild(labelText);
        label.appendChild(helpBtn);

        const input = document.createElement('input');
        input.type = 'text';
        input.value = this.abcString;
        input.style.width = '120px';
        input.placeholder = "e.g. C D E";
        input.onchange = (e) => {
            this.abcString = e.target.value;
        };

        this.ui = { input, muteCheck };

        controls.appendChild(muteRow);
        controls.appendChild(label);
        controls.appendChild(input);
        this.bodyElement.appendChild(controls);

        return el;
    }

    updateUI() {
        if (this.ui) {
            this.ui.input.value = this.abcString;
            this.ui.muteCheck.checked = this.muted;
        }
    }

    onEvent(portName, payload) {
        if (portName === 'trigger') {
            if (this.muted) return;

            this.flashPort('trigger', 'input');

            // 1 beat duration from pulse
            const beatDuration = payload.duration !== undefined ? payload.duration : 500;

            // Parse
            const events = ABCParser.parse(this.abcString);
            if (!events || events.length === 0) {
                // Empty done immediately?
                this.send('done', { type: 'done', time: Date.now(), duration: beatDuration });
                return;
            }

            let accumulatedTime = 0;

            events.forEach((event, index) => {
                const eventDuration = event.duration * beatDuration;

                // Timing logic: Schedule this note at `accumulatedTime`
                const startTime = accumulatedTime;

                // If it's a note (not rest)
                if (event.type === 'note') {
                    const timeoutId = setTimeout(() => {
                        this.send('note', {
                            pitch: event.pitch,
                            duration: eventDuration, // Full duration until next note
                            velocity: 0.8
                        });
                        this.pulseVisual();
                        this.activeTimeouts.delete(timeoutId);
                    }, startTime);
                    this.activeTimeouts.add(timeoutId);
                }

                // Advance time
                accumulatedTime += eventDuration;
            });

            // Schedule DONE signal at the very end
            const doneId = setTimeout(() => {
                this.send('done', {
                    type: 'done',
                    time: Date.now(),
                    duration: beatDuration
                });
                this.activeTimeouts.delete(doneId);
            }, accumulatedTime);
            this.activeTimeouts.add(doneId);
        }
    }

    start() {
        //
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
                abcString: this.abcString,
                muted: this.muted
            }
        };
    }
}
