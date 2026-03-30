import { Box } from '../core/Box.js';

export class TouchBox extends Box {
    constructor(id, x, y) {
        super(id, 'Touch', x, y);
        this.startTime = 0;
        this.active = false;
    }

    setupPorts() {
        this.addOutput('pulse');
    }

    createDOM() {
        const el = super.createDOM();

        const content = document.createElement('div');
        content.style.padding = '10px';
        content.style.display = 'flex';
        content.style.justifyContent = 'center';

        const btn = document.createElement('button');
        btn.innerText = 'TOUCH';
        btn.style.width = '60px';
        btn.style.height = '60px';
        btn.style.borderRadius = '50%';
        btn.style.border = 'none';
        btn.style.background = '#444';
        btn.style.color = '#fff';
        btn.style.fontWeight = 'bold';
        btn.style.cursor = 'pointer';
        btn.style.outline = 'none';
        btn.style.transition = 'all 0.1s';
        btn.style.boxShadow = '0 4px 6px rgba(0,0,0,0.3)';

        // Mouse Events
        btn.addEventListener('mousedown', (e) => this.handlePress(e, btn));
        window.addEventListener('mouseup', (e) => this.handleRelease(e, btn));

        // Touch Events (for actual touch devices if needed later, but mouse is mapped usually)
        // Let's stick to mouse for desktop usage as requested "clicked and held down"

        this.ui = { btn };
        content.appendChild(btn);
        this.bodyElement.appendChild(content);

        return el;
    }

    handlePress(e, btn) {
        if (e.button !== 0) return; // Left click only
        this.active = true;
        this.startTime = Date.now();

        btn.style.transform = 'scale(0.95)';
        btn.style.background = '#ff8800'; // Orange active
        btn.style.boxShadow = '0 0 10px #ff8800';
    }

    handleRelease(e, btn) {
        if (!this.active) return;
        this.active = false;

        const duration = Date.now() - this.startTime;

        // Send Pulse
        this.send('pulse', {
            type: 'pulse',
            time: Date.now(),
            duration: duration
        });

        // Reset visual
        if (this.ui && this.ui.btn) {
            this.ui.btn.style.transform = 'scale(1)';
            this.ui.btn.style.background = '#444';
            this.ui.btn.style.boxShadow = '0 4px 6px rgba(0,0,0,0.3)';
        }
    }

    updateUI() {
        // No persistent state to restore for now
    }
}
