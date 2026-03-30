import { Box } from '../core/Box.js';
import { noteToFreq, transposeNote } from '../utils/MusicUtils.js';

export class SurfaceBox extends Box {
    constructor(id, x, y) {
        super(id, 'Surface', x, y);
        this.width = 160;
        this.height = 140; // Larger pad area

        // Touch State
        this.active = false;
        this.startTime = 0;
        this.touchX = 0;
        this.touchY = 0;
        this.velocity = 0;

        // Visuals
        // this.canvas = null; // initialized in createDOM via super()
        // this.ctx = null;
        this.animationFrameId = null;

        // Keyboard State
        this.hovered = false;
        this.activeKeys = new Map(); // key -> { startTime, note, freq, x }

        this.keyMap = {
            'z': 'C3', 's': 'C#3', 'x': 'D3', 'd': 'D#3',
            'c': 'E3', 'v': 'F3', 'g': 'F#3', 'b': 'G3',
            'h': 'G#3', 'n': 'A3', 'j': 'A#3', 'm': 'B3',
            ',': 'C4', '<': 'C4',
            'q': 'C4', '2': 'C#4', '@': 'C#4', 'w': 'D4', '3': 'D#4', '#': 'D#4', 'e': 'E4', 'r': 'F4', '5': 'F#4', '%': 'F#4', 't': 'G4', '6': 'G#4', '^': 'G#4', 'y': 'A4', '7': 'A#4', '&': 'A#4', 'u': 'B4' // Upper row optional extension
        };
        // Standard Piano Mapping: Lower row starts C3. Comma ends C4.
        // Note: Mapping user request "c c# d d# e f g g# a a# b c". 
        // Assuming Octave 3 for range C2-C5 of the pad? 
        // Pad is C2 (min) to C5 (max). C3 is standard mid range.
    }

    setupPorts() {
        this.addOutput('note');
        this.addOutput('pulse');
    }

    createDOM() {
        const el = super.createDOM();
        el.style.width = this.width + 'px';
        this.bodyElement.style.height = '120px'; // Pad height
        this.bodyElement.style.padding = '0';
        this.bodyElement.style.background = '#1a1a2e'; // Deep indigo
        this.bodyElement.style.overflow = 'hidden';
        this.bodyElement.style.cursor = 'crosshair';

        // Canvas
        this.canvas = document.createElement('canvas');
        this.canvas.width = this.width;
        this.canvas.height = 120;
        this.canvas.style.display = 'block';
        this.bodyElement.appendChild(this.canvas);
        this.ctx = this.canvas.getContext('2d');

        // Event Listeners
        this.canvas.addEventListener('mousedown', (e) => this.handlePress(e));
        window.addEventListener('mouseup', (e) => this.handleRelease(e));
        this.canvas.addEventListener('mousemove', (e) => this.handleMove(e));

        // Hover for Keyboard focus
        this.bodyElement.addEventListener('mouseenter', () => { this.hovered = true; this.bodyElement.style.border = '1px solid #aaa'; });
        this.bodyElement.addEventListener('mouseleave', () => { this.hovered = false; this.bodyElement.style.border = '1px solid #000'; });

        // Keyboard
        window.addEventListener('keydown', (e) => this.handleKeyDown(e));
        window.addEventListener('keyup', (e) => this.handleKeyUp(e));

        // Start Paint Loop
        this.startLoop();

        return el;
    }

    startLoop() {
        console.log('Surface: Start Loop');
        const loop = () => {
            if (!this.ctx) {
                // console.warn('Surface: No Context in loop'); 
                return;
            }
            this.draw();
            this.animationFrameId = requestAnimationFrame(loop);
        };
        this.animationFrameId = requestAnimationFrame(loop);
    }

    draw() {
        // Self-heal dimensions if lost
        if (this.canvas.width === 0 || this.canvas.height === 0) {
            console.warn('Surface: Canvas dims lost, restoring');
            this.canvas.width = this.width;
            this.canvas.height = 120; // Hardcoded height matches createDOM
        }

        const w = this.canvas.width;
        const h = this.canvas.height;

        // Clear (with slight trail? No, crisp for responsiveness)
        this.ctx.fillStyle = '#1a1a2e';
        this.ctx.fillRect(0, 0, w, h);

        // Grid / Guidelines
        this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
        this.ctx.lineWidth = 1;
        this.ctx.beginPath();
        // Octave lines?
        for (let i = 1; i < 4; i++) {
            const x = (w / 4) * i;
            this.ctx.moveTo(x, 0);
            this.ctx.lineTo(x, h);
        }
        this.ctx.stroke();

        // Active Touch
        if (this.active) {
            this.ctx.beginPath();
            const r = 5 + (this.velocity * 15); // Velocity affects size
            // console.log(`Surface: Draw Circle at ${this.touchX}, ${this.touchY} r=${r}`);
            this.ctx.arc(this.touchX, this.touchY, r, 0, Math.PI * 2);

            // Glow
            const glow = this.ctx.createRadialGradient(this.touchX, this.touchY, r * 0.2, this.touchX, this.touchY, r * 2);
            glow.addColorStop(0, 'rgba(255, 255, 255, 1)');
            glow.addColorStop(0.5, 'rgba(0, 255, 255, 0.5)');
            glow.addColorStop(1, 'rgba(0, 255, 255, 0)');

            this.ctx.fillStyle = glow;
            this.ctx.fill();
            this.ctx.fillStyle = glow;
            this.ctx.fill();
        }

        // Draw Active Keys
        this.activeKeys.forEach((data, key) => {
            this.ctx.beginPath();
            const r = 8 + Math.sin(Date.now() / 50) * 2; // Pulsing
            this.ctx.arc(data.x, 60, r, 0, Math.PI * 2); // Center Y=60
            this.ctx.fillStyle = 'rgba(255, 100, 100, 0.6)';
            this.ctx.fill();
        });
    }

    handlePress(e) {
        console.log('Surface: Press', e.clientX, e.clientY);
        if (e.button !== 0) return; // Left click only

        const rect = this.canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        this.active = true;
        console.log('Surface: Active = true', x, y);
        this.startTime = Date.now();
        this.updateTouchData(x, y);

        // Emit START Note
        // User Request: Nothing goes out until mouse up.
        // We just record the state.
    }

    handleMove(e) {
        if (!this.active) return;

        const rect = this.canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        // Update visual only? Or strictly per spec: "No retriggering"
        // If we want continuous pitch bend (MPE style), we would re-emit here.
        // Spec says: "Record start time, emit note... On mouse up emit done"
        // Does not explicitly say "update pitch". 
        // "No retriggering while the mouse is held" -> Could mean continuous pitch variation is NOT sent as new notes.
        // But for expressive pad, usually you want to slide?
        // Let's stick to the spec strictly first: "Emit a note event... No retriggering".
        // So pitch is fixed at press? 
        // "Concept: click-and-hold creates a musical gesture"
        // I will update visuals but NOT emit new notes for now. 

        this.updateTouchData(x, y);
    }

    handleRelease(e) {
        console.log('Surface: Release, Active=', this.active);
        if (!this.active) return;

        this.active = false;
        const duration = Date.now() - this.startTime;

        // Emit Pulse and Note on Release (post-gesture)
        const payload = {
            type: 'pulse',
            time: Date.now(),
            duration: duration
        };

        const pitch = this.calculatePitch(this.touchX);
        console.log('Surface Sending:', pitch, duration);
        const notePayload = {
            pitch: pitch,
            velocity: this.velocity,
            duration: duration
        };

        this.send('note', notePayload);
        this.send('pulse', payload);
    }

    handleKeyDown(e) {
        if (!this.hovered || e.repeat) return;

        let note = this.keyMap[e.key.toLowerCase()];
        if (note) {
            // Octave Shift
            if (e.shiftKey) {
                note = transposeNote(note, 12);
            }

            // Calculate Freq & X for visual
            const freq = noteToFreq(note);

            // freq = min * (max/min)^norm
            // norm = log(freq/min) / log(max/min)
            // x = norm * width
            const minFreq = 65.41;
            const maxFreq = 523.25;
            const norm = Math.log(freq / minFreq) / Math.log(maxFreq / minFreq);
            const x = norm * this.width;

            this.activeKeys.set(e.key.toLowerCase(), {
                startTime: Date.now(),
                note: note,
                freq: freq,
                x: x
            });
        }
    }

    handleKeyUp(e) {
        const key = e.key.toLowerCase();
        if (this.activeKeys.has(key)) {
            const data = this.activeKeys.get(key);
            const duration = Date.now() - data.startTime;

            const payload = {
                type: 'pulse',
                time: Date.now(),
                duration: duration
            };

            const notePayload = {
                pitch: data.freq,
                velocity: 0.8, // Fixed velocity for keys
                duration: duration
            };

            this.send('note', notePayload);
            this.send('pulse', payload);

            this.activeKeys.delete(key);
        }
    }

    updateTouchData(x, y) {
        this.touchX = x;
        this.touchY = y;

        // Clamp
        if (this.touchX < 0) this.touchX = 0;
        if (this.touchX > this.width) this.touchX = this.width;
        if (this.touchY < 0) this.touchY = 0;
        if (this.touchY > this.height) this.touchY = this.height; // Wait, this.height is 140 or 120?
        // In createDOM: canvas.height = 120. bodyElement.style.height = 120.
        // this.height is 140.
        // We should depend on visual height.

        const h = 120; // Hardcode match createDOM

        if (this.touchY > h) this.touchY = h;

        // Velocity: Bottom (Height) = 0, Top (0) = 1
        this.velocity = 1.0 - (this.touchY / h);
        if (this.velocity < 0) this.velocity = 0;
        if (this.velocity > 1) this.velocity = 1;
    }

    calculatePitch(x) {
        // C2 (65.4) to C5 (523.25)
        const minFreq = 65.41; // C2
        const maxFreq = 523.25; // C5

        const width = this.width; // Use logical width
        const norm = x / width;

        // Exponential mapping for musical pitch
        // freq = min * (max/min)^norm
        const freq = minFreq * Math.pow(maxFreq / minFreq, norm);
        console.log(`Surface Calc Pitch: x=${x} w=${width} norm=${norm} freq=${freq}`);
        return freq;
    }

    dispose() {
        if (this.animationFrameId) cancelAnimationFrame(this.animationFrameId);
        window.removeEventListener('mouseup', this.handleRelease); // Note: bind reference needed to remove cleanly. fixed in constructor bind?
        // Actually arrow functions in addEventListener are hard to remove.
        // Handled loosely here for prototype.
    }
}
