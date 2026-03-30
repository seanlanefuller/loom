import { Box } from '../core/Box.js';

export class RestBox extends Box {
    constructor(id, x, y) {
        super(id, 'Rest', x, y);
        this.durationPulses = 1;
        this.activeTimeouts = new Set();
    }

    setupPorts() {
        this.addInput('trigger');
        this.addOutput('done');
    }

    createDOM() {
        // Defaults
        this.durationPulses = this.durationPulses || 1;

        const el = super.createDOM();

        const controls = document.createElement('div');
        controls.style.padding = '5px';

        // Duration Input
        const durRow = document.createElement('div');
        durRow.innerHTML = '<span style="font-size:10px; color:#aaa">Dur:</span> ';
        const durIn = document.createElement('input');
        durIn.type = 'number';
        durIn.min = 0.1;
        durIn.max = 16;
        durIn.step = 0.1;
        durIn.value = this.durationPulses;
        durIn.style.width = '50px';
        durIn.onchange = (e) => this.durationPulses = parseFloat(e.target.value);
        durRow.appendChild(durIn);

        this.ui = { durIn };

        controls.appendChild(durRow);
        this.bodyElement.appendChild(controls);

        return el;
    }

    updateUI() {
        if (this.ui) {
            this.ui.durIn.value = this.durationPulses;
        }
    }

    onEvent(portName, payload) {
        // We only care about trigger
        if (portName === 'trigger') {
            this.flashPort('trigger', 'input');

            const baseDuration = payload.duration !== undefined ? payload.duration : 500;
            const totalDuration = baseDuration * this.durationPulses;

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

    serialize() {
        return {
            ...super.serialize(),
            params: {
                durationPulses: this.durationPulses
            }
        };
    }
}
