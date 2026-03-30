import { Cable } from './Cable.js';
import { globalEventBus } from './EventBus.js';

export class WireManager {
    constructor(workspaceInfo) {
        this.svgLayer = document.getElementById('cable-layer');
        this.workspace = document.getElementById('workspace');

        this.isDragging = false;
        this.dragCable = null; // Cable instance for the ghost wire
        this.startPort = null; // { boxId, portName, type, element }

        this.activeCables = []; // List of { cable, sourceId, sourcePort, targetId, targetPort }

        this.bindEvents();

        // Listen for box moves to update cables
        window.addEventListener('box-moved', (e) => this.onBoxMoved(e.detail.id));
        // Listen for traffic to flash cables
        window.addEventListener('loom-traffic', (e) => this.flashCable(e.detail));
    }

    bindEvents() {
        // Delegation for port mousedown
        this.workspace.addEventListener('mousedown', (e) => {
            if (e.target.classList.contains('port')) {
                this.onPortDown(e);
            }
        });

        document.addEventListener('mousemove', (e) => this.onMouseMove(e));
        document.addEventListener('mouseup', (e) => this.onMouseUp(e));
    }

    onPortDown(e) {
        const portEl = e.target;
        // Only allow dragging from Output for now (or Input? typically Output -> Input)
        // Let's allow Output -> Input flow.
        if (portEl.dataset.type !== 'output') return;

        this.isDragging = true;
        this.startPort = {
            boxId: portEl.closest('.box').id,
            portName: portEl.dataset.portName,
            type: portEl.dataset.type,
            element: portEl
        };

        const startPos = this.getPortCenter(portEl);

        // Create ghost cable
        this.dragCable = new Cable(this.svgLayer, startPos.x, startPos.y, startPos.x, startPos.y);
        this.dragCable.element.style.pointerEvents = 'none'; // Don't block mouse
        if (this.dragCable.hitElement) {
            this.dragCable.hitElement.style.pointerEvents = 'none';
        }

        // Highlight compatible inputs
        const inputs = this.workspace.querySelectorAll('.port[data-type="input"]');
        inputs.forEach(el => el.classList.add('highlight-compatible'));
    }

    onMouseMove(e) {
        if (!this.isDragging || !this.dragCable) return;

        const startPos = this.getPortCenter(this.startPort.element);
        const endPos = this.getRelativePos(e.clientX, e.clientY);

        this.dragCable.update(startPos.x, startPos.y, endPos.x, endPos.y);
    }

    onMouseUp(e) {
        if (!this.isDragging) return;

        // Check if we landed on a valid input port
        const targetEl = document.elementFromPoint(e.clientX, e.clientY);

        if (targetEl && targetEl.classList.contains('port') && targetEl.dataset.type === 'input') {
            this.finalizeConnection(targetEl);
        }

        // Cleanup ghost
        if (this.dragCable) {
            this.dragCable.remove();
            this.dragCable = null;
        }

        // Remove highlights
        const inputs = this.workspace.querySelectorAll('.port[data-type="input"]');
        inputs.forEach(el => el.classList.remove('highlight-compatible'));

        this.isDragging = false;
        this.startPort = null;
    }

    finalizeConnection(targetEl) {
        const targetBoxId = targetEl.closest('.box').id;
        const targetPortName = targetEl.dataset.portName;

        const sourceBoxId = this.startPort.boxId;
        const sourcePortName = this.startPort.portName;

        // Add logic to prevent duplicates or invalid connections if needed
        if (sourceBoxId === targetBoxId) {
            return; // Prevent self-connection
        }

        // 1. Logic Connection
        globalEventBus.connect(sourceBoxId, sourcePortName, targetBoxId, targetPortName);

        // 2. Visual Connection
        this.createVisualCable(sourceBoxId, sourcePortName, targetBoxId, targetPortName);
    }

    createVisualCable(sourceId, sourcePort, targetId, targetPort) {
        const sourceBox = document.getElementById(sourceId);
        const targetBox = document.getElementById(targetId);

        if (!sourceBox || !targetBox) return;

        const sourceEl = sourceBox.querySelector(`.port[data-port-name="${sourcePort}"][data-type="output"]`);
        const targetEl = targetBox.querySelector(`.port[data-port-name="${targetPort}"][data-type="input"]`);

        const p1 = this.getPortCenter(sourceEl);
        const p2 = this.getPortCenter(targetEl);

        const cable = new Cable(this.svgLayer, p1.x, p1.y, p2.x, p2.y);

        // Store reference
        const cableData = { cable, sourceId, sourcePort, targetId, targetPort };
        this.activeCables.push(cableData);

        // Handle deletion
        cable.onRemove = () => {
            globalEventBus.disconnect(sourceId, sourcePort, targetId, targetPort);
            cable.remove();
            this.activeCables = this.activeCables.filter(c => c !== cableData);
        };
    }

    clearVisuals() {
        // Destroy all visual cables but don't disconnect logic
        // Actually, we can just remove elements.
        this.activeCables.forEach(item => {
            const { cable } = item;
            if (cable.element && cable.element.parentElement) {
                cable.element.parentElement.removeChild(cable.element);
            }
            if (cable.hitElement && cable.hitElement.parentElement) {
                cable.hitElement.parentElement.removeChild(cable.hitElement);
            }
        });
        this.activeCables = [];
    }

    onBoxMoved(boxId) {
        // Update all cables connected to this box
        this.activeCables.forEach(c => {
            if (c.sourceId === boxId || c.targetId === boxId) {
                const sourceBox = document.getElementById(c.sourceId);
                const targetBox = document.getElementById(c.targetId);
                const sourceEl = sourceBox.querySelector(`.port[data-port-name="${c.sourcePort}"][data-type="output"]`);
                const targetEl = targetBox.querySelector(`.port[data-port-name="${c.targetPort}"][data-type="input"]`);

                const p1 = this.getPortCenter(sourceEl);
                const p2 = this.getPortCenter(targetEl);

                c.cable.update(p1.x, p1.y, p2.x, p2.y);
            }
        });
    }

    flashCable({ sourceBoxId, sourcePort, targetBoxId, targetPort }) {
        const found = this.activeCables.find(c =>
            c.sourceId === sourceBoxId && c.sourcePort === sourcePort &&
            c.targetId === targetBoxId && c.targetPort === targetPort
        );
        if (found) {
            found.cable.flash();
        }
    }

    // Helpers
    getPortCenter(el) {
        const rect = el.getBoundingClientRect();
        // We need coords relative to the workspace container (which is relative or static?)
        // The SVG is absolute covering the workspace.
        // Workspace has 'relative' position.
        const wsRect = this.workspace.getBoundingClientRect();

        return {
            x: rect.left - wsRect.left + rect.width / 2,
            y: rect.top - wsRect.top + rect.height / 2
        };
    }

    getRelativePos(clientX, clientY) {
        const wsRect = this.workspace.getBoundingClientRect();
        return {
            x: clientX - wsRect.left,
            y: clientY - wsRect.top
        };
    }
}
