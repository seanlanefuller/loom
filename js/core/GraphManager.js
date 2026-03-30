import { globalEventBus } from './EventBus.js';
import { GraphRegistry } from './GraphRegistry.js';
import { FlowBox } from '../boxes/FlowBox.js';
import { EchoBox } from '../boxes/EchoBox.js';
import { FieldBox } from '../boxes/FieldBox.js';
import { ProbeBox } from '../boxes/ProbeBox.js';
import { SurfaceBox } from '../boxes/SurfaceBox.js';


export class GraphManager {
    constructor(wireManager, onBoxAdded) {
        this.id = `graph-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        this.wireManager = wireManager;
        this.boxes = new Map(); // id -> Box
        this.isPlaying = false;
        this.onBoxAdded = onBoxAdded; // Callback
    }

    addBox(type, x, y) {
        const id = `${type.toLowerCase().replace(/\s/g, '-')}-${Date.now()}`;
        const box = GraphRegistry.create(type, id, x, y);
        if (box) {
            box.graphId = this.id; // Assign Graph Context
            this.boxes.set(id, box);
            document.getElementById('workspace').appendChild(box.element);

            // Notify listener (e.g. NestBox)
            if (this.onBoxAdded) {
                this.onBoxAdded(box);
            }

            // Auto-start if global playing and box supports it
            if (this.isPlaying && typeof box.start === 'function') {
                box.start();
            }

            return box;
        }
    }

    start() {
        this.isPlaying = true;
        this.boxes.forEach(box => {
            if (typeof box.start === 'function') {
                box.start();
            }
        });
    }

    stop() {
        this.isPlaying = false;
        this.boxes.forEach(box => {
            if (typeof box.stop === 'function') {
                box.stop();
            }
        });
    }

    // ... (existing methods)

    attachDOM(workspaceEl) {
        this.boxes.forEach(box => {
            workspaceEl.appendChild(box.element);
            box.updateUI(); // Ensure state visual
        });
        // Re-render cables?
        // WireManager handles its own SVG layer? 
        // We might need to tell WireManager to "show" its cables.
        // Actually WireManager manipulates DOM directly on create.
        // If we clear workspace, cables (SVG) are gone?
        // Note: #cable-layer is separate from .box.
        // We need to manage the cable layer too.

        // Let's assume WireManager has a `redrawAll()` or we just rebuild them.
        this.rebuildCables();
    }

    detachDOM() {
        // Remove boxes from DOM
        this.boxes.forEach(box => {
            if (box.element.parentElement) {
                box.element.parentElement.removeChild(box.element);
            }
        });
        // Clear cables
        this.wireManager.clearVisuals();
    }

    rebuildCables() {
        // We rely on EventBus? No, EventBus has logic connections.
        // We need separate storage of connections per GraphManager?
        // YES. Hierarchical EventBus issue.
        // GlobalEventBus connects everything universally.
        // But for visual rendering, we only want to draw cables relevant to this graph.
        // We need `this.connections` in GraphManager.

        // This is a missing piece. GraphManager didn't track connections, only boxes.
        // We need to track connections this graph owns.

        // Temporary fix: Iterate all Global connections, filter by if source/target are in this.boxes?

        globalEventBus.connections.forEach((targets, sourceKey) => {
            const [srcId, srcPort] = sourceKey.split(':');
            if (this.boxes.has(srcId)) {
                targets.forEach(targetKey => {
                    const [tgtId, tgtPort] = targetKey.split(':');
                    if (this.boxes.has(tgtId)) {
                        this.wireManager.createVisualCable(srcId, srcPort, tgtId, tgtPort);
                    }
                });
            }
        });
    }

    removeBox(id) {
        const box = this.boxes.get(id);
        if (!box) return;

        // 0. Cleanup resources
        if (typeof box.dispose === 'function') {
            box.dispose();
        }

        // 1. Remove cables logic
        const cablesToRemove = this.wireManager.activeCables.filter(c => c.sourceId === id || c.targetId === id);
        cablesToRemove.forEach(c => c.cable.onRemove());

        // 2. Remove DOM
        if (box.element.parentElement) {
            box.element.parentElement.removeChild(box.element);
        }

        // 3. Remove from memory
        this.boxes.delete(id);
        globalEventBus.unregisterBox(id);
    }

    // ... existing clear/load methods update if needed ...

    clear() {
        Array.from(this.boxes.keys()).forEach(id => this.removeBox(id));
    }

    load(data) {
        this.clear();

        // 1. Create Boxes
        data.boxes.forEach(b => {
            const box = this.addBox(b.type, b.x, b.y);
            if (box) {
                // Restore ID (addBox generates a new one, we must use the saved one)
                // Actually addBox takes type, x, y. It generates ID.
                // We need to override the ID.
                this.boxes.delete(box.id); // Remove auto-generated
                globalEventBus.unregisterBox(box.id);

                box.id = b.id;
                box.element.id = b.id; // Update DOM ID

                this.boxes.set(box.id, box);
                globalEventBus.registerBox(box);

                // Restore Core Wireless State
                if (b.broadcastPulses !== undefined) {
                    box.broadcastPulses = b.broadcastPulses;
                }

                // Restore Params
                box.setData(b.params);

                // Force UI Update (to reflect wireless state etc)
                if (typeof box.updateUI === 'function') {
                    box.updateUI();
                }
            }
        });

        // 2. Create Connections
        data.connections.forEach(conn => {
            const sourceId = conn.source;
            if (conn.targets) {
                conn.targets.forEach(target => {
                    // Check if activeCables format or EventBus format?
                    // Save format: { source: id, targets: [targetId...] } 
                    // Wait, main.js save logic: 
                    // connections: Array.from(globalEventBus.connections.entries()).map(([k, v]) => ({ source: k, targets: Array.from(v) }))
                    // EventBus connections: Map<sourceId, Set<targetId>>?
                    // No, EventBus stores specific ports?
                    // Let's check EventBus serialization in main.js
                });
            }
        });

        // Wait, main.js said:
        // connections: Array.from(globalEventBus.connections.entries()).map(([k, v]) => ({ source: k, targets: Array.from(v) }))
        // globalEventBus.connections is Map<string, Set<string>> where key is "boxId:port" and value is "boxId:port"

        data.connections.forEach(conn => {
            const sourceKey = conn.source; // "boxId:port"
            const [srcId, srcPort] = sourceKey.split(':');

            conn.targets.forEach(targetKey => {
                const [tgtId, tgtPort] = targetKey.split(':');

                globalEventBus.connect(srcId, srcPort, tgtId, tgtPort);
                this.wireManager.createVisualCable(srcId, srcPort, tgtId, tgtPort);
            });
        });
    }
}
