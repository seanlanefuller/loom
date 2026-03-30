import { globalEventBus } from './EventBus.js';

const BOX_ICONS = {
    'Clock': '⏰',
    'Note': '🎵',
    'Rest': '🛑',
    'Drum': '🥁',
    'Shift': '🔁',
    'Split': '➗',
    'Glyph': '✪',
    'ABC': '✪', // Fallback if type is still ABC somewhere
    'Touch': '👆',
    'Nest': '📦',
    'Texture': '🌫️',
    'Audio Out': '🔊',
    'Probe': '📟',
    'Clock In': '📥',
    'Clock Out': '📤',
    'Note In': '📥',
    'Note Out': '📤'
};

export class Box {
    constructor(id, type, x, y) {
        this.id = id;
        this.type = type;
        this.x = x;
        this.y = y;
        this.y = y;
        this.collapsed = false;
        this.broadcastPulses = true; // Default to allowing wireless pulses
        this.inputs = [];  // Array of port names
        this.outputs = []; // Array of port names

        // Register self
        globalEventBus.registerBox(this);

        this.element = this.createDOM();
        this.updatePosition();
        this.updateCollapseState(); // Apply initial state
    }

    setupPorts() {
        // To be overridden by subclasses
        // e.g. this.addInput('click'); this.addOutput('note');
    }

    addInput(name) {
        this.inputs.push(name);
    }

    addOutput(name) {
        this.outputs.push(name);
    }

    createDOM() {
        const el = document.createElement('div');
        el.className = `box box-${this.type.toLowerCase().replace(/\s/g, '-')}`;
        el.id = this.id;
        el.style.left = `${this.x}px`;
        el.style.top = `${this.y}px`;

        // Header
        const header = document.createElement('div');
        header.className = 'box-header';

        const title = document.createElement('span');
        const icon = BOX_ICONS[this.type] || '📦';
        title.innerText = `${icon} ${this.type}`;

        const toggleBtn = document.createElement('span');
        toggleBtn.innerText = '▼';
        toggleBtn.className = 'toggle-btn';
        toggleBtn.style.cursor = 'pointer';
        toggleBtn.style.marginRight = '5px';
        toggleBtn.style.fontSize = '10px';
        toggleBtn.onclick = (e) => {
            e.stopPropagation();
            this.collapsed = !this.collapsed;
            this.updateCollapseState();
        };

        header.appendChild(toggleBtn);

        // Broadcast Toggle (Antenna)
        const broadcastBtn = document.createElement('span');
        broadcastBtn.innerText = '📡';
        broadcastBtn.className = 'broadcast-btn';
        broadcastBtn.title = 'Broadcast Wireless Pulses (Toggle)';
        broadcastBtn.style.cursor = 'pointer';
        broadcastBtn.style.marginRight = '5px';
        broadcastBtn.style.fontSize = '12px';
        broadcastBtn.style.opacity = this.broadcastPulses ? '1.0' : '0.3';

        broadcastBtn.onclick = (e) => {
            e.stopPropagation();
            this.broadcastPulses = !this.broadcastPulses;
            this.updateWirelessUI(); // Immediate feedback
        };
        this.wirelessBtn = broadcastBtn; // Store reference
        header.appendChild(broadcastBtn);

        header.appendChild(title);

        const deleteBtn = document.createElement('span');
        deleteBtn.innerText = '×';
        deleteBtn.className = 'delete-btn';
        deleteBtn.title = 'Delete';

        deleteBtn.onmousedown = (e) => e.stopPropagation();
        deleteBtn.onclick = (e) => {
            e.stopPropagation();
            window.dispatchEvent(new CustomEvent('request-box-delete', { detail: { id: this.id } }));
        };

        header.appendChild(deleteBtn);
        el.appendChild(header);

        // Content Wrapper
        const content = document.createElement('div');
        content.className = 'box-content';

        // IO Section (Top)
        const ioSection = document.createElement('div');
        ioSection.className = 'io-section';

        const inputCol = document.createElement('div');
        inputCol.className = 'io-column inputs';

        const outputCol = document.createElement('div');
        outputCol.className = 'io-column outputs';

        ioSection.appendChild(inputCol);
        ioSection.appendChild(outputCol);
        content.appendChild(ioSection);

        // Params Section (Bottom)
        const paramsSection = document.createElement('div');
        paramsSection.className = 'params-section';
        this.bodyElement = paramsSection; // Subclasses append controls here
        content.appendChild(paramsSection);

        el.appendChild(content);

        // Render Ports
        this.setupPorts();
        this.renderPorts(inputCol, outputCol);

        // Drag handling
        this.setupDrag(header);

        this.setupDrag(header);

        return el;
    }

    updateCollapseState() {
        if (!this.bodyElement) return;

        const toggleBtn = this.element.querySelector('.toggle-btn');
        if (this.collapsed) {
            this.bodyElement.classList.add('collapsed');
            if (toggleBtn) toggleBtn.style.transform = 'rotate(-90deg)';
        } else {
            this.bodyElement.classList.remove('collapsed');
            if (toggleBtn) toggleBtn.style.transform = 'rotate(0deg)';
        }
    }

    renderPorts(inputContainer, outputContainer) {
        // Inputs
        this.inputs.forEach(portName => {
            const row = document.createElement('div');
            row.className = 'port-row input-row';

            const port = document.createElement('div');
            port.className = 'port port-input';
            port.dataset.portName = portName;
            port.dataset.type = 'input';
            port.title = portName;

            const label = document.createElement('span');
            label.className = 'port-label';
            label.innerText = portName;

            row.appendChild(port);
            row.appendChild(label);
            inputContainer.appendChild(row);
        });

        // Outputs
        this.outputs.forEach(portName => {
            const row = document.createElement('div');
            row.className = 'port-row output-row';

            const label = document.createElement('span');
            label.className = 'port-label';
            label.innerText = portName;

            const port = document.createElement('div');
            port.className = 'port port-output';
            port.dataset.portName = portName;
            port.dataset.type = 'output';
            port.title = portName;

            row.appendChild(label);
            row.appendChild(port);
            outputContainer.appendChild(row);
        });
    }

    setupDrag(handle) {
        let isDragging = false;
        let startX, startY, initialLeft, initialTop;

        handle.addEventListener('mousedown', (e) => {
            isDragging = true;
            startX = e.clientX;
            startY = e.clientY;
            initialLeft = this.x;
            initialTop = this.y;

            this.element.style.zIndex = 100; // Bring to front

            document.body.addEventListener('mousemove', onMove);
            document.body.addEventListener('mouseup', onUp);
        });

        const onMove = (e) => {
            if (!isDragging) return;
            const dx = e.clientX - startX;
            const dy = e.clientY - startY;

            this.x = initialLeft + dx;
            this.y = initialTop + dy;
            this.updatePosition();
        };

        const onUp = () => {
            isDragging = false;
            this.element.style.zIndex = '';
            document.body.removeEventListener('mousemove', onMove);
            document.body.removeEventListener('mouseup', onUp);
        };
    }

    updatePosition() {
        this.element.style.transform = `translate(${this.x}px, ${this.y}px)`;
        // Note: We use transform for performance, but need to keep x/y updated for saving eventually.
        // Actually, let's stick to left/top for simplicity in this phase if transform complicates cable logic later.
        // But transform is better. Let's send an event that position changed so cables update.
        this.element.style.left = '0';
        this.element.style.top = '0';
        // Wait, for drag logic above I used left/top in style. 
        // Let's revert to simple left/top updates for Phase 1. 
        this.element.style.transform = '';
        this.element.style.left = `${this.x}px`;
        this.element.style.top = `${this.y}px`;

        window.dispatchEvent(new CustomEvent('box-moved', { detail: { id: this.id } }));
    }

    // --- Box Logic Interface ---

    send(portName, payload) {
        // Flash output port visual
        this.flashPort(portName, 'output');

        if (globalEventBus.hasConnections(this.id, portName)) {
            globalEventBus.emit(this.id, portName, payload);
        } else {
            // Orphan Logic: Auto-route

            // Notify Broadcast Listeners (Probes) of this "attempt"
            // This ensures Probes see events even if they aren't wired or successfully zapped yet.
            globalEventBus.broadcast(this.id, portName, payload);

            let target = null;
            let targetPort = 'trigger'; // Default target port

            // 1. Note/Audio Outputs -> Nearest Audio Block
            if (portName === 'note' || portName === 'audio' || (payload && payload.pitch)) {
                // Note: AudioBox, EchoBox, Sampler usually accept notes (or process audio)
                // DrumBox usually accepts triggers, not notes (unless it has pitch mod?)
                // Let's stick to explicitly "Audio" capable things.
                // User Request: Echo block shouldn't be a wireless receiver of notes.
                target = this.findNearest(b => ['Audio Out', 'Sampler'].includes(b.type));

                // If sending a note, we usually assume the target keeps the 'note' port semantics 
                // (AudioBox handles 'note' event)
                // If output is 'audio' (EchoBox), target also likely expects data on 'note' or 'trigger' depending on implementation.
                // AudioBox handles buffer playback on 'note' port.
                targetPort = 'note';
            }
            // 2. Pulse/Trigger Outputs -> Nearest Block with 'trigger' input
            else {
                // Check if Broadcast is enabled
                if (this.broadcastPulses) {
                    // Find ANY block that has a 'trigger' input
                    target = this.findNearest(b => b.inputs && b.inputs.includes('trigger'));
                    targetPort = 'trigger';
                }
            }

            if (target) {
                this.drawZap(target);
                // Send wireless event.
                // If we determined specific targetPort semantics, use it?
                // Box.onEvent usually dispatches on portName.
                // If I send 'done' (portName), and target expects 'trigger', I should call target.onEvent('trigger', ...)

                // If it was a note, we send as 'note' (or whatever portName was, assuming 'note')
                // If it was valid pulse (trigger, done, clock), we map to 'trigger'.

                const finalPort = (portName === 'note' || portName === 'audio') ? 'note' : 'trigger';

                target.onEvent(finalPort, { ...payload, source: 'wireless' });
            }

            // Notify Broadcast Listeners (Probes)
            // We pass the target ID so Probes near the TARGET can see this event too.
            const targetIds = target ? [target.id] : [];
            globalEventBus.broadcast(this.id, portName, payload, targetIds);
        }
    }

    onEvent(portName, payload) {
        this.flashPort(portName, 'input');
        // Flash input port visual
        // Subclasses implement logic here
    }

    flashPort(portName, type) {
        const selector = `.port[data-port-name="${portName}"][data-type="${type}"]`;
        const portEl = this.element.querySelector(selector);
        if (portEl) {
            portEl.classList.add('active');
            setTimeout(() => portEl.classList.remove('active'), 100);
        }
    }

    setSelection(isSelected) {
        if (isSelected) {
            this.element.classList.add('selected');
        } else {
            this.element.classList.remove('selected');
        }
    }

    serialize() {
        return {
            id: this.id,
            type: this.type,
            x: this.x,
            y: this.y,
            collapsed: this.collapsed,
            broadcastPulses: this.broadcastPulses, // Save wireless state
            params: {} // Subclasses will extend this
        };
    }

    setData(params) {
        if (!params) return;
        Object.assign(this, params);
        if (params.collapsed !== undefined) {
            this.collapsed = params.collapsed;
            this.updateCollapseState();
        }
        this.updateWirelessUI(); // Update base class UI
        this.updateUI(); // Update subclass UI
    }

    updateUI() {
        // Subclasses implement this to update DOM from state
    }

    updateWirelessUI() {
        if (this.wirelessBtn) {
            this.wirelessBtn.style.opacity = this.broadcastPulses ? '1.0' : '0.2';
            this.wirelessBtn.style.textDecoration = this.broadcastPulses ? 'none' : 'line-through';
        }
    }

    dispose() {
        // Subclasses override to cleanup resources (intervals, audio nodes, etc.)
        // Default cleanup if any?
    }

    // --- Auto-Routing Helpers ---

    // --- Auto-Routing Helpers ---

    findNearest(predicate) {
        let nearest = null;
        let minDesc = Infinity;
        const myCenter = this.getCenter();

        // Access all boxes from EventBus
        for (const box of globalEventBus.boxes.values()) {
            if (box.id === this.id) continue;
            // Graph Scope Check
            if (box.graphId !== this.graphId) continue;

            // Custom Check
            if (predicate && !predicate(box)) continue;

            const center = this.getCenterOf(box);
            const dx = center.x - myCenter.x;
            const dy = center.y - myCenter.y;
            const d = dx * dx + dy * dy;
            if (d < minDesc) {
                minDesc = d;
                nearest = box;
            }
        }
        return nearest;
    }

    // Deprecated wrapper for backward compatibility if needed, using new logic
    findNearestAudio() {
        return this.findNearest(b => ['Audio Out', 'Sampler', 'Echo'].includes(b.type));
    }

    getCenter() {
        return this.getCenterOf(this);
    }

    getCenterOf(box) {
        return { x: box.x + 50, y: box.y + 50 };
    }

    drawZap(target) {
        const from = this.getCenter();
        const to = this.getCenterOf(target);
        const ws = document.getElementById('workspace');
        if (!ws) return;

        const line = document.createElement('div');
        line.style.position = 'absolute';
        line.style.background = '#fff';
        line.style.height = '2px';
        line.style.boxShadow = '0 0 5px #fff';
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

        ws.appendChild(line);
        setTimeout(() => line.remove(), 100);
    }
}
