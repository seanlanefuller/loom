import { Box } from '../core/Box.js';
import { globalEventBus } from '../core/EventBus.js';

export class FieldBox extends Box {
    constructor(id, x, y) {
        super(id, 'Field', x, y);

        // Params
        this.mode = 'Accumulation'; // Accumulation, Density
        this.radius = 200; // Pixels
        this.threshold = 5; // Accumulation: Max Charge. Density: Count.

        // State
        this.charge = 0.0;
        // State
        this.charge = 0.0;
        this.history = []; // For Density: timestamps
        this.lastTriggerTime = 0;
        this.cooldown = 100; // ms Refractory period

        // Listener binding
        this.onBroadcast = this.onBroadcast.bind(this);

        // Register Global Listener (Must be after bind)
        globalEventBus.subscribeBroadcast(this.onBroadcast);
    }

    createDOM() {
        // Init Defaults
        this.mode = this.mode ?? 'Accumulation';
        this.radius = this.radius ?? 200;
        this.threshold = this.threshold ?? 5;

        // Note: super.createDOM() calls createDOM() on this instance via polymorphism
        // So we can't register listeners here safely if they depend on 'this' being fully init
        // Moved to constructor.

        const el = super.createDOM();
        el.classList.add('field-box'); // Special styling

        const container = document.createElement('div');
        container.style.padding = '5px';
        container.style.display = 'flex';
        container.style.flexDirection = 'column';
        container.style.gap = '5px';
        container.style.minWidth = '120px';

        // Mode Select
        const modeSelect = document.createElement('select');
        ['Accumulation', 'Density'].forEach(m => {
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
            this.renderParams();
        };
        container.appendChild(modeSelect);

        // Params Container
        const paramsDiv = document.createElement('div');
        this.ui = { modeSelect, paramsDiv };
        container.appendChild(paramsDiv);
        this.bodyElement.appendChild(container);

        this.renderParams();
        this.drawRadius(el); // Pass el explicitly

        return el;
    }

    renderParams() {
        this.ui.paramsDiv.innerHTML = '';

        // Radius Slider
        const rRow = this.createSliderRow('Radius', 50, 500, this.radius, (v) => {
            this.radius = v;
            this.updateRadiusVisual();
        });
        this.ui.paramsDiv.appendChild(rRow);

        // Threshold Slider
        const label = this.mode === 'Accumulation' ? 'Sens.' : 'Count';
        const min = this.mode === 'Accumulation' ? 1 : 2;
        const max = this.mode === 'Accumulation' ? 20 : 20;

        const tRow = this.createSliderRow(label, min, max, this.threshold, (v) => this.threshold = v);
        this.ui.paramsDiv.appendChild(tRow);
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
        inp.step = 1;
        inp.value = val;
        inp.style.width = '60px';
        inp.oninput = (e) => callback(parseFloat(e.target.value));

        row.appendChild(lbl);
        row.appendChild(inp);
        return row;
    }

    // --- Spatial Logic ---

    drawRadius(container = null) {
        // We need a visual indicator. 
        // For simplicity, let's append an SVG circle to the workspace directly? 
        // Or inside the box element but absolute positioned with negative margins?
        // Inside box is better for moving with it.

        const target = container || this.element;
        if (!target) return; // Safety

        if (this.radiusCircle) this.radiusCircle.remove();

        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        svg.style.position = 'absolute';
        svg.style.top = '50%';
        svg.style.left = '50%';
        svg.style.transform = 'translate(-50%, -50%)';
        svg.style.width = '1000px';
        svg.style.height = '1000px';
        svg.style.pointerEvents = 'none'; // Click through
        svg.style.zIndex = '-1'; // Behind box

        const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        circle.setAttribute('cx', '500');
        circle.setAttribute('cy', '500');
        circle.setAttribute('r', this.radius);
        circle.setAttribute('fill', 'none');
        circle.setAttribute('stroke', 'rgba(100, 255, 218, 0.1)'); // Cyan faint
        circle.setAttribute('stroke-width', '2');
        circle.setAttribute('stroke-dasharray', '5, 5');

        svg.appendChild(circle);
        target.appendChild(svg);
        this.radiusCircle = circle;
    }

    updateRadiusVisual() {
        if (this.radiusCircle) {
            this.radiusCircle.setAttribute('r', this.radius);
        }
    }

    onBroadcast(sourceBoxId, sourcePort, payload) {
        if (sourceBoxId === this.id) return; // Ignore self

        const sourceBox = globalEventBus.boxes.get(sourceBoxId);
        if (!sourceBox) return;

        // Graph Scope Check
        if (sourceBox.graphId !== this.graphId) return;

        // Calculate Distance
        // Box x,y are usually top-left. Let's use center.
        const myCenter = this.getCenter();
        const srcCenter = this.getCenterOf(sourceBox);

        const dx = myCenter.x - srcCenter.x;
        const dy = myCenter.y - srcCenter.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist <= this.radius) {
            this.processEvent(sourceBox, dist);
        }
    }

    processEvent(sourceBox, dist) {
        // Cooldown Check
        if (Date.now() - this.lastTriggerTime < this.cooldown) return;

        // Visual Feedack (Spark)
        this.drawSpark(this.getCenterOf(sourceBox), this.getCenter());

        if (this.mode === 'Accumulation') {
            // Threshold is actually "Sensitivity divider" here? 
            // Better: Add 1. Threshold is Max.
            this.charge += 1;

            // Visual feedback on charge?
            this.element.style.boxShadow = `0 0 ${this.charge * 2}px rgba(100, 255, 218, 0.5)`;

            if (this.charge >= this.threshold) {
                this.charge = 0;
                this.trigger();
            }
        }
        else if (this.mode === 'Density') {
            const now = Date.now();
            this.history.push(now);

            // Filter old events (Window = 500ms fixed?)
            const windowMs = 500;
            this.history = this.history.filter(t => now - t < windowMs);

            if (this.history.length >= this.threshold) {
                this.history = []; // Reset or debounce?
                this.trigger();
            }
        }
    }

    trigger() {
        this.lastTriggerTime = Date.now();

        // Field Box emits pulses/triggers.
        // User Rule: "Disconnected pulse outputs... go to the trigger of the nearest block."
        // Field Box is effectively a wireless pulse generator.

        const target = this.findNearest(b => b.inputs && b.inputs.includes('trigger'));

        if (target) {
            this.drawZap(target); // Uses simplified Box method

            // Send trigger wireless
            target.onEvent('trigger', { source: 'Field' });
        }

        // Flash self
        this.element.style.borderColor = '#fff';
        setTimeout(() => this.element.style.borderColor = '#444', 100);
    }

    // --- Helpers ---

    // Inherited from Box: findNearestAudio, getCenter, drawZap (was drawZap, here drawSpark/drawZap differ?)

    // FieldBox uses 'drawSpark' for inputs and 'drawZap' for outputs.
    // Box has drawZap now.
    // fieldBox.drawZap signature was (from, to). Box.drawZap is (target).
    // Box.drawZap calculates centers internally.
    // fieldBox.trigger implementation needs update to use inheritance properly.

    drawSpark(from, to) {
        // Keep this for input visualization ( sparks from source to field center )
        const ws = document.getElementById('workspace');
        if (!ws) return;
        const line = document.createElement('div');
        line.style.position = 'absolute';
        line.style.background = 'rgba(100, 255, 218, 0.4)';
        line.style.height = '1px';
        line.style.pointerEvents = 'none';

        const dx = to.x - from.x;
        const dy = to.y - from.y;
        const len = Math.sqrt(dx * dx + dy * dy);
        const angle = Math.atan2(dy, dx) * 180 / Math.PI;

        line.style.width = `${len}px`;
        line.style.left = `${from.x}px`;
        line.style.top = `${from.y}px`;
        line.style.transformOrigin = '0 0';
        line.style.transform = `rotate(${angle}deg)`;
        line.style.transition = 'opacity 0.2s';

        ws.appendChild(line);
        requestAnimationFrame(() => line.style.opacity = '0');
        setTimeout(() => line.remove(), 200);
    }


    // Cleanup
    dispose() {
        globalEventBus.unsubscribeBroadcast(this.onBroadcast);
        super.dispose();
    }

    serialize() {
        return {
            ...super.serialize(),
            params: {
                mode: this.mode,
                radius: this.radius,
                threshold: this.threshold
            }
        };
    }
}
