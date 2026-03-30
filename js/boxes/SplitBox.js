import { Box } from '../core/Box.js';

export class SplitBox extends Box {
    constructor(id, x, y) {
        super(id, 'Split', x, y);
        this.subdivisions = 2; // Default to 2
        this.activeTimeouts = new Set();
    }

    setupPorts() {
        this.addInput('trigger');
        this.addOutput('pulse');
    }

    createDOM() {
        // Defaults
        this.subdivisions = this.subdivisions || 2;

        const el = super.createDOM();

        const controls = document.createElement('div');
        controls.style.padding = '5px';

        // Subdivisions Input
        const subRow = document.createElement('div');
        subRow.innerHTML = '<span style="font-size:10px; color:#aaa">Divisions:</span> ';
        const subIn = document.createElement('input');
        subIn.type = 'number';
        subIn.min = 2;
        subIn.max = 16;
        subIn.value = this.subdivisions;
        subIn.style.width = '40px';
        subIn.onchange = (e) => this.subdivisions = parseInt(e.target.value);
        subRow.appendChild(subIn);

        this.ui = { subIn };

        controls.appendChild(subRow);
        this.bodyElement.appendChild(controls);

        return el;
    }

    updateUI() {
        if (this.ui) {
            this.ui.subIn.value = this.subdivisions;
        }
    }

    onEvent(portName, payload) {
        if (portName === 'trigger') {
            const now = Date.now();
            const totalDuration = payload.duration !== undefined ? payload.duration : 1000;
            const stepDuration = totalDuration / this.subdivisions;

            // Schedule the subdivided pulses
            for (let i = 0; i < this.subdivisions; i++) {
                const delay = i * stepDuration;

                const timeoutId = setTimeout(() => {
                    this.send('pulse', {
                        type: 'pulse',
                        time: Date.now(),
                        duration: stepDuration, // Downstream boxes see this shorter duration
                        subdivisionIndex: i,
                        totalSubdivisions: this.subdivisions
                    });
                    this.pulseVisual();
                    this.activeTimeouts.delete(timeoutId);
                }, delay);

                this.activeTimeouts.add(timeoutId);
            }
        }
    }

    start() {
        // Reset if needed
    }

    stop() {
        this.activeTimeouts.forEach(id => clearTimeout(id));
        this.activeTimeouts.clear();
    }

    pulseVisual() {
        this.element.style.borderColor = '#fff';
        setTimeout(() => {
            this.element.style.borderColor = '';
        }, 50);
    }

    serialize() {
        return {
            ...super.serialize(),
            params: {
                subdivisions: this.subdivisions
            }
        };
    }
}
