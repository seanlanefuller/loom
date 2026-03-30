import { Box } from '../core/Box.js';

export class FlowBox extends Box {
    constructor(id, x, y) {
        super(id, 'Flow', x, y);

        // Params
        this.mode = 'Alternate'; // Alternate, Switch, Random
        this.prob = 0.5;         // For Random
        this.countA = 4;         // For Switch
        this.countB = 4;         // For Switch

        // State
        this.index = 0;
        this.lastOutput = null; // 'A' or 'B' for viz
    }

    setupPorts() {
        this.addInput('trigger');
        this.addInput('reset');
        this.addOutput('A');
        this.addOutput('B');
    }

    createDOM() {
        // Init Defaults if loading
        this.mode = this.mode ?? 'Alternate';
        this.prob = this.prob ?? 0.5;
        this.countA = this.countA ?? 4;
        this.countB = this.countB ?? 4;

        const el = super.createDOM();

        const container = document.createElement('div');
        container.style.padding = '5px';
        container.style.display = 'flex';
        container.style.flexDirection = 'column';
        container.style.gap = '5px';
        container.style.minWidth = '100px';

        // 1. Mode Select
        const modeSelect = document.createElement('select');
        ['Alternate', 'Switch', 'Random'].forEach(m => {
            const opt = document.createElement('option');
            opt.value = m;
            opt.innerText = m;
            modeSelect.appendChild(opt);
        });
        modeSelect.value = this.mode;
        modeSelect.style.width = '100%';
        modeSelect.style.background = '#333';
        modeSelect.style.color = '#fff';
        modeSelect.style.border = '1px solid #555';
        modeSelect.onchange = (e) => {
            this.mode = e.target.value;
            this.updateUIVisibility();
        };
        container.appendChild(modeSelect);

        // 2. Params Container
        const paramsDiv = document.createElement('div');
        paramsDiv.id = 'flow-params';
        container.appendChild(paramsDiv);

        this.ui = { modeSelect, paramsDiv };
        this.bodyElement.appendChild(container);

        this.renderParams();

        return el;
    }

    renderParams() {
        this.ui.paramsDiv.innerHTML = '';

        if (this.mode === 'Random') {
            const row = this.createSliderRow('Prob B', 0, 1, this.prob, (v) => this.prob = v);
            this.ui.paramsDiv.appendChild(row);
        } else if (this.mode === 'Switch') {
            const r1 = this.createNumberRow('Count A', 1, 16, this.countA, (v) => this.countA = v);
            const r2 = this.createNumberRow('Count B', 1, 16, this.countB, (v) => this.countB = v);
            this.ui.paramsDiv.appendChild(r1);
            this.ui.paramsDiv.appendChild(r2);
        }
        // Alternate has no params
    }

    updateUIVisibility() {
        this.renderParams();
    }

    createSliderRow(label, min, max, val, callback) {
        const row = document.createElement('div');
        row.style.display = 'flex';
        row.style.justifyContent = 'space-between';
        row.style.fontSize = '12px';
        row.style.color = '#aaa';

        const lbl = document.createElement('span');
        lbl.innerText = label;

        const inp = document.createElement('input');
        inp.type = 'range';
        inp.min = min;
        inp.max = max;
        inp.step = 0.05;
        inp.value = val;
        inp.style.width = '60px';
        inp.oninput = (e) => callback(parseFloat(e.target.value));

        row.appendChild(lbl);
        row.appendChild(inp);
        return row;
    }

    createNumberRow(label, min, max, val, callback) {
        const row = document.createElement('div');
        row.style.display = 'flex';
        row.style.justifyContent = 'space-between';
        row.style.fontSize = '12px';
        row.style.color = '#aaa';

        const lbl = document.createElement('span');
        lbl.innerText = label;

        const inp = document.createElement('input');
        inp.type = 'number';
        inp.min = min;
        inp.max = max;
        inp.value = val;
        inp.style.width = '40px';
        inp.style.background = '#222';
        inp.style.color = '#fff';
        inp.style.border = '1px solid #444';
        inp.onchange = (e) => callback(parseInt(e.target.value));

        row.appendChild(lbl);
        row.appendChild(inp);
        return row;
    }

    // --- Logic ---

    onEvent(port, payload) {
        if (port === 'reset') {
            this.reset();
            return;
        }

        if (port === 'trigger') {
            this.flashPort('trigger', 'input');
            const target = this.decideRoute();

            this.send(target, payload);

            // Visuals
            this.flashPort(target, 'output');
            this.lastOutput = target;

            // Advance State
            this.index++;
        }
    }

    decideRoute() {
        if (this.mode === 'Alternate') {
            return (this.index % 2 === 0) ? 'A' : 'B';
        }
        else if (this.mode === 'Switch') {
            const total = this.countA + this.countB;
            const pos = this.index % total;
            return (pos < this.countA) ? 'A' : 'B';
        }
        else if (this.mode === 'Random') {
            return (Math.random() < this.prob) ? 'B' : 'A';
        }
        return 'A';
    }

    reset() {
        this.index = 0;
        this.lastOutput = null;
        // Maybe visual flash to indicate reset?
    }

    start() {
        // Reset state on graph start
        this.reset();
    }

    updateUI() {
        if (this.ui) {
            this.ui.modeSelect.value = this.mode;
            this.renderParams();
        }
    }

    serialize() {
        return {
            ...super.serialize(),
            params: {
                mode: this.mode,
                prob: this.prob,
                countA: this.countA,
                countB: this.countB
            }
        };
    }
}
