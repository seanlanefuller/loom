import { Box } from '../core/Box.js';
import { GraphManager } from '../core/GraphManager.js';
import { WireManager } from '../core/WireManager.js';
import { globalEventBus } from '../core/EventBus.js';

export class NestBox extends Box {
    constructor(id, x, y) {
        super(id, 'Nest', x, y);

        // Each NestBox has its own independent graph context
        this.wireManager = new WireManager(); // Need independent wire manager? 
        // Or can we share? We probably want independent so we don't render hidden wires.
        // But WireManager attaches to global DOM #cable-layer. 
        // We will need to clear/swap cable layers when navigating.

        // Pass callback to bind outputs
        this.childGraph = new GraphManager(this.wireManager, (box) => {
            if (box.type === 'Clock Out') {
                box.onOutput = (payload) => {
                    this.send('clock', payload);
                };
            } else if (box.type === 'Note Out') {
                box.onOutput = (payload) => {
                    this.send('note', payload);
                };
            }
        });
        this.childGraph.isNested = true; // Flag for special handling if needed

        // Auto-create I/O nodes inside?
        // User requirements say "It has 2 inputs and 2 outputs".
        // It implies the internal graph *should* have corresponding matching nodes?
        // Let's auto-create them for convenience, or let user add them.
        // Auto-creation ensures they exist.
    }

    setupPorts() {
        this.addInput('clock');
        this.addInput('note');
        this.addOutput('clock');
        this.addOutput('note');
    }

    // Override createDOM to add "Open" button
    createDOM() {
        const el = super.createDOM();
        const btnRow = document.createElement('div');
        btnRow.style.padding = '5px';

        const openBtn = document.createElement('button');
        openBtn.innerText = 'Open';
        openBtn.style.width = '100%';
        openBtn.style.cursor = 'pointer';
        openBtn.onclick = (e) => {
            e.stopPropagation();
            window.dispatchEvent(new CustomEvent('request-open-nest', { detail: { boxId: this.id, graph: this.childGraph } }));
        };

        btnRow.appendChild(openBtn);
        this.bodyElement.appendChild(btnRow);
        return el;
    }

    onEvent(portName, payload) {
        super.onEvent(portName, payload);

        // Proxy Signal IN: Parent -> Child
        // Find the "Clock In" or "Note In" box inside childGraph and trigger it.

        const targetType = (portName === 'clock') ? 'Clock In' : 'Note In';

        // Find boxes of this type
        // This is O(N), could be optimized
        this.childGraph.boxes.forEach(box => {
            if (box.type === targetType) {
                // Manually trigger the "phantom" input
                if (box.trigger) box.trigger(payload);
            }
        });
    }

    // Determine how to handle Child -> Parent
    // We need to listen to the child graph's "Out" boxes.
    // When the child graph is initialized or changed, we should attach listeners?
    // Or do this dynamically?
    // Best place: When we add a box to childGraph, check if it's an Out box.
    // But GraphManager doesn't emit "box-added" events easily yet.

    // Alternative: We can inject a callback into the I/O boxes when they are created inside the child graph?
    // But how do we know when they are created?

    // Let's modify GraphManager or just poll? No polling.
    // Let's make `NestBox` attach itself to `childGraph`?

    setupChildListeners() {
        // This needs to run whenever a specific IO box is added.
        // Maybe we just hardwire it: "Note Out" boxes call `this.onOutput` which bubbles?
    }

    serialize() {
        const base = super.serialize();

        // 1. Serialize child boxes
        const childBoxes = Array.from(this.childGraph.boxes.values()).map(b => b.serialize());
        const childIds = new Set(this.childGraph.boxes.keys());

        // 2. Serialize child connections
        // We iterate global connections and find ones purely internal to this nest.
        // If a connection crosses boundaries (proxy), it is handled by the NestBox ports in the parent graph?
        // Techinically, NestBox Input -> Child Input is a logic link?
        // No, `NestBox.onEvent` manually triggers Child Input. It's not a bus connection.
        // So we only care about connections between children.

        const childConnections = [];
        globalEventBus.connections.forEach((targets, sourceKey) => {
            const [srcId, srcPort] = sourceKey.split(':');

            if (childIds.has(srcId)) {
                targets.forEach(targetKey => {
                    const [tgtId, tgtPort] = targetKey.split(':');
                    if (childIds.has(tgtId)) {
                        // This is an internal connection
                        // Find or create entry
                        let conn = childConnections.find(c => c.source === sourceKey);
                        if (!conn) {
                            conn = { source: sourceKey, targets: [] };
                            childConnections.push(conn);
                        }
                        conn.targets.push(targetKey);
                    }
                });
            }
        });

        // Create the childData object
        const childData = {
            boxes: childBoxes,
            connections: childConnections
        };

        // Inject into params so GraphManager.load picks it up
        base.params.childData = childData;

        return base;
    }

    start() {
        this.childGraph.start();
    }

    stop() {
        this.childGraph.stop();
    }

    setData(data) {
        super.setData(data);
        if (data.childData) {
            // Reconstruct child graph
            this.childGraph.load(data.childData);
            // Ensure they are not visible in the root workspace until opened
            this.childGraph.detachDOM();
        }
    }

    dispose() {
        // Recursively destroy children
        if (this.childGraph) {
            this.childGraph.clear();
        }
    }
}
