import { Box } from '../core/Box.js';
import { globalEventBus } from '../core/EventBus.js';

export class ProbeBox extends Box {
    constructor(id, x, y) {
        super(id, 'Probe', x, y);
        this.width = 150; // Wider than normal boxes
        this.height = 100;

        // Visualization State
        this.particles = [];
        this.animationFrameId = null;
        // Note: canvas and ctx are initialized in createDOM (called by super)


        // Bind for cleanup
        this.onBroadcast = this.onBroadcast.bind(this);
        globalEventBus.subscribeBroadcast(this.onBroadcast);
    }

    setupPorts() {
        this.addInput('pulse');
        this.addInput('note');
        // No outputs by default
    }

    createDOM() {
        // Probe is fixed size for visualization
        this.width = 150;
        this.height = 100;

        const el = super.createDOM();
        el.style.width = this.width + 'px';
        this.bodyElement.style.height = '80px'; // dedicated space
        this.bodyElement.style.padding = '0';
        this.bodyElement.style.background = '#000';
        this.bodyElement.style.overflow = 'hidden';

        // Canvas
        this.canvas = document.createElement('canvas');
        this.canvas.width = this.width;
        this.canvas.height = 80;
        this.canvas.style.display = 'block';
        this.canvas.style.border = '1px solid #00ff00';
        this.canvas.style.boxSizing = 'border-box';
        this.bodyElement.appendChild(this.canvas);

        this.ctx = this.canvas.getContext('2d');

        // Range Visualizer
        const range = 250; // Match logic
        const circle = document.createElement('div');
        circle.style.position = 'absolute';
        circle.style.width = `${range * 2}px`;
        circle.style.height = `${range * 2}px`;
        circle.style.border = '1px dashed rgba(255, 255, 255, 0.1)';
        circle.style.borderRadius = '50%';
        circle.style.pointerEvents = 'none';
        // Center it: Box is 150w. 
        // We want center of circle to match center of box.
        // Left = (BoxW - CircleW) / 2
        circle.style.left = `${(this.width - (range * 2)) / 2}px`;
        // Top = (BoxH - CircleH) / 2
        // Note: this.height is 100 roughly. 
        circle.style.top = `${(this.height - (range * 2)) / 2}px`;
        circle.style.zIndex = '-1'; // Behind box

        el.appendChild(circle);

        // Start Loop
        this.startLoop();

        return el;
    }

    startLoop() {
        const loop = () => {
            if (!this.ctx) return;
            this.draw();
            this.animationFrameId = requestAnimationFrame(loop);
        };
        this.animationFrameId = requestAnimationFrame(loop);
    }

    draw() {
        const w = this.canvas.width;
        const h = this.canvas.height;

        // Decay Trail
        this.ctx.fillStyle = 'rgba(0, 10, 20, 0.2)'; // Dark cyan tint
        this.ctx.fillRect(0, 0, w, h);

        // Draw Particles
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];

            // Move particles (Scroll Left)
            p.x -= 2; // Speed constant

            this.ctx.beginPath();
            if (p.type === 'pulse') {
                // Vertical Line
                const alpha = p.life;
                this.ctx.strokeStyle = `rgba(100, 255, 255, ${alpha})`;
                this.ctx.lineWidth = 1; // Thinner line for precision
                this.ctx.moveTo(p.x, 0); // Full height
                this.ctx.lineTo(p.x, h);
                this.ctx.stroke();
            } else if (p.type === 'note') {
                // Orb
                const alpha = p.life;
                const r = p.size * alpha;
                this.ctx.fillStyle = p.color;
                this.ctx.globalAlpha = p.life;
                this.ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
                this.ctx.fill();
                this.ctx.globalAlpha = 1.0;
            }

            // Life decay
            p.life -= p.decay;

            // Cleanup conditions: Dead OR Off-screen LEFT
            if (p.life <= 0 || p.x < -10) {
                this.particles.splice(i, 1);
            }
        }
    }

    // --- Input Handling ---

    onEvent(portName, payload) {
        super.onEvent(portName, payload);
        // Wired Input -> Always visualize
        this.spawnVisual(portName, payload, 0); // Distance 0
    }

    onBroadcast(sourceBoxId, sourcePort, payload, targetIds) {
        // console.log('Probe Broadcast RX:', sourceBoxId, sourcePort);

        // If we are wired, we ignore ambient monitoring to keep it clean?
        // User spec: "If wired, Probe visualizes only its wired inputs."
        const isWired = globalEventBus.hasConnections(null, null); // Wait, hasConnections checks OUTPUTS of a source.
        // We need to know if WE have inputs.
        // Box.js doesn't track incoming connections easily unless we query EventBus.
        // Let's implement a simple check in EventBus or just rely on heuristics.
        // "Inputs" array is just definitions.

        // Actually, checking if WE are connected is hard without iterating all connections.
        // Optimization: Let's trust the user or just check "isWired" flag if we track it.
        // For now, let's look at `WireManager` or `EventBus`.
        // Efficient way: EventBus doesn't index by target.
        // We'll iterate EventBus once on setup? No, dynamic.

        // Alternative: Use a heuristic. If we received an `onEvent` recently, we are wired?
        // Or just visualize EVERYTHING but dim the wireless ones?
        // Spec: "If wired, Probe visualizes only its wired inputs." -> Strict mode.

        // Let's add a `isWired` check helper to EventBus later, or simply ignore this optimization for MVP 
        // and check if *ANY* cable connects to this box ID.
        // Actually, let's assume if the source is "wireless", we visualize it as spatial?
        // But Wired events come via onEvent.

        // Let's iterate `globalEventBus.connections` is messy.
        // Let's just visualize spatial events if we haven't received a wired event recently?
        // Or better: Checking connections is O(N_connections). Not too bad.

        let amIWired = false;
        // Search connections for target == this.id
        for (const targets of globalEventBus.connections.values()) {
            for (const tKey of targets) {
                if (tKey.startsWith(this.id + ':')) {
                    amIWired = true;
                    break;
                }
            }
            if (amIWired) break;
        }

        if (amIWired) return; // Strict mode: ignore ambient if wired.

        // Ignore self
        if (sourceBoxId === this.id) return;

        // Check Distance
        const sourceBox = globalEventBus.boxes.get(sourceBoxId);
        if (!sourceBox) {
            // console.warn('Probe: Source box not found', sourceBoxId);
            return;
        }

        // Graph Scope
        if (sourceBox.graphId !== this.graphId) {
            // console.log('Probe: Graph ID mismatch', sourceBox.graphId, this.graphId);
            return;
        }

        const range = 250; // 250px radius
        const center = this.getCenter();
        const otherCenter = this.getCenterOf(sourceBox);

        const dx = center.x - otherCenter.x;
        const dy = center.y - otherCenter.y;
        const distSq = dx * dx + dy * dy;

        let inRange = (distSq < range * range);
        let distance = Math.sqrt(distSq);

        // If source is out of range, check if any TARGET is in range
        // This allows seeing "Incoming" triggers from far away sources
        if (!inRange && targetIds && targetIds.length > 0) {
            for (const tid of targetIds) {
                const tBox = globalEventBus.boxes.get(tid);
                if (tBox && tBox.graphId === this.graphId) {
                    const tCenter = this.getCenterOf(tBox);
                    const tDx = center.x - tCenter.x;
                    const tDy = center.y - tCenter.y;
                    const tDistSq = tDx * tDx + tDy * tDy;
                    if (tDistSq < range * range) {
                        inRange = true;
                        // Use the target distance for visual "fading" if we wanted, 
                        // but sticking to source distance or 0 might be cleaner?
                        // Let's use the local distance so it looks "strong"
                        distance = Math.sqrt(tDistSq);
                        break;
                    }
                }
            }
        }

        if (inRange) {
            // Visualize!
            // Map port to type
            const type = (sourcePort === 'note' || payload.pitch) ? 'note' : 'pulse';
            this.spawnVisual(type, payload, distance);
        }
    }

    spawnVisual(type, payload, distance) {
        if (!this.canvas) return;

        if (type === 'pulse' || type === 'trigger' || type === 'clock' || type === 'done') {
            this.particles.push({
                type: 'pulse',
                x: this.canvas.width, // Start at Right Edge
                y: 0,
                life: 1.0,
                decay: 0.01, // Slower decay to last the width
                color: '#fff'
            });
        } else {
            // Note
            // Map Pitch to Y
            // C4 is mid?
            // Simple hash or mapping if pitch exists
            let y = this.canvas.height / 2;
            let color = '#0ff';

            if (payload && payload.pitch) {
                if (typeof payload.pitch === 'number') {
                    // Numeric Frequency
                    const minF = 65, maxF = 1000;
                    const norm = Math.max(0, Math.min(1, Math.log(payload.pitch / minF) / Math.log(maxF / minF)));

                    y = this.canvas.height - (norm * this.canvas.height);
                    color = `hsl(${norm * 360}, 80%, 60%)`;
                } else {
                    // String Note
                    const charCode = payload.pitch.charCodeAt(0);
                    const octave = parseInt(payload.pitch[1]) || 4;
                    y = this.canvas.height - (((charCode - 65) + (octave * 7)) % 20) * (this.canvas.height / 20);
                    color = `hsl(${charCode * 20}, 80%, 60%)`;
                }
            }

            this.particles.push({
                type: 'note',
                x: this.canvas.width - 10,
                y: y,
                size: (payload && payload.velocity) ? (payload.velocity * 5) + 2 : 4,
                life: 1.0,
                decay: 0.02,
                color: color
            });
        }
    }

    dispose() {
        globalEventBus.unsubscribeBroadcast(this.onBroadcast);
        cancelAnimationFrame(this.animationFrameId);
    }
}
