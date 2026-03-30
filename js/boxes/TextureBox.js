import { Box } from '../core/Box.js';

export class TextureBox extends Box {
    constructor(id, x, y) {
        super(id, 'Texture', x, y);

        // Parameters
        this.textureType = 'Grit';
        this.density = 0.5;
        this.color = 0.5;
        this.motion = 0.5;
        this.shape = 'Decay';

        this.activeTimeouts = new Set();
    }

    setupPorts() {
        this.addInput('trigger');
        this.addOutput('note'); // Changed from 'done' to 'note' to act as a source
        this.addOutput('done');
    }

    createDOM() {
        this.textureType = this.textureType || 'Grit';
        this.density = this.density !== undefined ? this.density : 0.5;
        this.color = this.color !== undefined ? this.color : 0.5;
        this.motion = this.motion !== undefined ? this.motion : 0.5;
        this.shape = this.shape || 'Decay';

        const el = super.createDOM();

        const controls = document.createElement('div');
        controls.style.padding = '5px';
        controls.style.display = 'flex';
        controls.style.flexDirection = 'column';
        controls.style.gap = '5px';

        // Texture Type
        const typeSel = document.createElement('select');
        typeSel.style.width = '100%';
        typeSel.style.fontSize = '10px';
        const types = ['Grit', 'Silk', 'Grain', 'Static', 'Wind', 'Scrape', 'Chimes'];
        types.forEach(t => {
            const opt = document.createElement('option');
            opt.value = t;
            opt.innerText = t;
            if (t === this.textureType) opt.selected = true;
            typeSel.appendChild(opt);
        });
        typeSel.onchange = (e) => this.textureType = e.target.value;
        controls.appendChild(typeSel);

        // Sliders Helper
        const createSlider = (label, prop) => {
            const row = document.createElement('div');
            row.style.display = 'flex';
            row.style.alignItems = 'center';
            row.style.fontSize = '10px';
            row.style.color = '#ccc';

            const title = document.createElement('span');
            title.innerText = label;
            title.style.width = '45px';

            const slider = document.createElement('input');
            slider.type = 'range';
            slider.min = 0;
            slider.max = 100;
            slider.value = this[prop] * 100;
            slider.style.flex = 1;

            slider.oninput = (e) => {
                this[prop] = parseInt(e.target.value) / 100;
            };

            row.appendChild(title);
            row.appendChild(slider);
            return { row, slider };
        };

        const densityControl = createSlider('Dens', 'density');
        controls.appendChild(densityControl.row);

        const colorControl = createSlider('Color', 'color');
        controls.appendChild(colorControl.row);

        const motionControl = createSlider('Motion', 'motion');
        controls.appendChild(motionControl.row);

        // Shape
        const shapeRow = document.createElement('div');
        shapeRow.style.display = 'flex';
        shapeRow.style.alignItems = 'center';
        shapeRow.style.fontSize = '10px';
        shapeRow.style.color = '#ccc';
        const shapeLabel = document.createElement('span');
        shapeLabel.innerText = 'Shape';
        shapeLabel.style.width = '45px';

        const shapeSel = document.createElement('select');
        shapeSel.style.flex = 1;
        shapeSel.style.fontSize = '10px';
        const shapes = ['Impulse', 'Swell', 'Decay', 'Flutter'];
        shapes.forEach(s => {
            const opt = document.createElement('option');
            opt.value = s;
            opt.innerText = s;
            if (s === this.shape) opt.selected = true;
            shapeSel.appendChild(opt);
        });
        shapeSel.onchange = (e) => this.shape = e.target.value;

        shapeRow.appendChild(shapeLabel);
        shapeRow.appendChild(shapeSel);
        controls.appendChild(shapeRow);

        this.ui = {
            typeSel,
            densitySlider: densityControl.slider,
            colorSlider: colorControl.slider,
            motionSlider: motionControl.slider,
            shapeSel
        };

        this.bodyElement.appendChild(controls);
        return el;
    }

    updateUI() {
        if (this.ui) {
            this.ui.typeSel.value = this.textureType;
            this.ui.densitySlider.value = this.density * 100;
            this.ui.colorSlider.value = this.color * 100;
            this.ui.motionSlider.value = this.motion * 100;
            this.ui.shapeSel.value = this.shape;
        }
    }

    onEvent(portName, payload) {
        super.onEvent(portName, payload);
        if (portName === 'trigger') {
            const duration = payload.duration || 500;
            // Send note event to AudioBox
            this.send('note', {
                type: 'texture',
                pitch: 'Texture', // Fallback
                duration: duration,
                params: {
                    textureType: this.textureType,
                    density: this.density,
                    color: this.color,
                    motion: this.motion,
                    shape: this.shape
                }
            });

            this.pulseVisual();

            // Send done after duration
            const timeoutId = setTimeout(() => {
                this.send('done', {
                    time: Date.now(),
                    duration: duration
                });
                this.activeTimeouts.delete(timeoutId);
            }, duration);
            this.activeTimeouts.add(timeoutId);
        }
    }

    stop() {
        this.activeTimeouts.forEach(id => clearTimeout(id));
        this.activeTimeouts.clear();
    }

    pulseVisual() {
        if (this.textureType === 'Chimes') {
            this.element.style.boxShadow = '0 0 15px 5px rgba(200, 230, 255, 0.8)';
            this.element.style.borderColor = '#adf';
        } else {
            this.element.style.filter = 'brightness(1.5)';
        }

        setTimeout(() => {
            this.element.style.filter = '';
            this.element.style.boxShadow = '';
            this.element.style.borderColor = '';
        }, 300); // Longer fade for Chimes feel
    }

    serialize() {
        return {
            ...super.serialize(),
            params: {
                textureType: this.textureType,
                density: this.density,
                color: this.color,
                motion: this.motion,
                shape: this.shape,
                collapsed: this.collapsed
            }
        };
    }
}
