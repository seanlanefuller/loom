import { Box } from '../core/Box.js';

export class ClockBox extends Box {
    constructor(id, x, y) {
        super(id, 'Clock', x, y);
        this.bpm = 120;
        this.intervalId = null;
        this.isPlaying = false;

        // Trigger Limit
        this.limitEnabled = false;
        this.limitCount = 16;
        this.currentCount = 0;
    }

    setupPorts() {
        this.addOutput('pulse');
    }

    createDOM() {
        this.bpm = this.bpm || 120;
        this.limitEnabled = this.limitEnabled || false;
        this.limitCount = this.limitCount || 16;

        const el = super.createDOM();

        // Add specific UI for Clock (BPM Slider)
        const controlContainer = document.createElement('div');
        controlContainer.style.marginTop = '10px';
        controlContainer.style.display = 'flex';
        controlContainer.style.flexDirection = 'column';
        controlContainer.style.gap = '8px';
        controlContainer.style.fontSize = '12px';
        controlContainer.style.color = '#aaa';

        // BPM Control
        const bpmRow = document.createElement('div');
        const label = document.createElement('label');
        label.innerText = `BPM: ${this.bpm}`;
        const slider = document.createElement('input');
        slider.type = 'range';
        slider.min = 40;
        slider.max = 240;
        slider.value = this.bpm;
        slider.oninput = (e) => {
            this.bpm = parseInt(e.target.value);
            label.innerText = `BPM: ${this.bpm}`;
            if (this.isPlaying) {
                this.stop();
                this.start();
            }
        };
        bpmRow.appendChild(label);
        bpmRow.appendChild(slider);
        controlContainer.appendChild(bpmRow);

        // Limit Control
        const limitRow = document.createElement('div');
        limitRow.style.display = 'flex';
        limitRow.style.alignItems = 'center';
        limitRow.style.gap = '5px';

        const limitCheck = document.createElement('input');
        limitCheck.type = 'checkbox';
        limitCheck.checked = this.limitEnabled;
        limitCheck.onchange = (e) => {
            this.limitEnabled = e.target.checked;
        };

        const limitLabel = document.createElement('span');
        limitLabel.innerText = "Stop after:";

        const limitInput = document.createElement('input');
        limitInput.type = 'number';
        limitInput.style.fontSize = '12px';
        limitInput.style.width = '40px';
        limitInput.min = 1;
        limitInput.value = this.limitCount;
        limitInput.onchange = (e) => {
            this.limitCount = parseInt(e.target.value);
        };

        limitRow.appendChild(limitCheck);
        limitRow.appendChild(limitLabel);
        limitRow.appendChild(limitInput);
        controlContainer.appendChild(limitRow);

        this.ui = { label, slider, limitCheck, limitInput };

        this.bodyElement.appendChild(controlContainer);

        return el;
    }

    updateUI() {
        if (this.ui) {
            this.ui.slider.value = this.bpm;
            this.ui.label.innerText = `BPM: ${this.bpm}`;
            this.ui.limitCheck.checked = this.limitEnabled;
            this.ui.limitInput.value = this.limitCount;
        }
    }

    start() {
        if (this.isPlaying) return;
        this.isPlaying = true;
        this.currentCount = 0;
        // Delay first tick to ensure all other boxes have been started/reset
        setTimeout(() => this.scheduleTick(), 0);
    }

    stop() {
        if (this.intervalId) {
            clearTimeout(this.intervalId);
            this.intervalId = null;
        }
        this.isPlaying = false;
    }

    scheduleTick() {
        if (!this.isPlaying) return;

        // Check limit
        if (this.limitEnabled) {
            if (this.currentCount >= this.limitCount) {
                this.stop();
                return;
            }
            this.currentCount++;
        }

        const intervalMs = (60 / this.bpm) * 1000;

        this.send('pulse', {
            type: 'click',
            time: Date.now(),
            duration: intervalMs // Carry the beat duration
        });

        this.intervalId = setTimeout(() => this.scheduleTick(), intervalMs);
    }

    serialize() {
        return {
            ...super.serialize(),
            params: {
                bpm: this.bpm,
                limitEnabled: this.limitEnabled,
                limitCount: this.limitCount
            }
        };
    }
}
