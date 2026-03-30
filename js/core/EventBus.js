
export class EventBus {
    constructor() {
        // connections: Map<SourceKey, Set<TargetKey>>
        // Key format: "boxId:portName"
        this.connections = new Map();
        this.boxes = new Map(); // Map<boxId, BoxInstance>
        this.broadcastListeners = new Set(); // Set<Function>
    }

    subscribeBroadcast(callback) {
        this.broadcastListeners.add(callback);
    }

    unsubscribeBroadcast(callback) {
        this.broadcastListeners.delete(callback);
    }

    registerBox(box) {
        this.boxes.set(box.id, box);
    }

    unregisterBox(boxId) {
        this.boxes.delete(boxId);
    }

    connect(sourceBoxId, sourcePort, targetBoxId, targetPort) {
        const sourceKey = `${sourceBoxId}:${sourcePort}`;
        const targetKey = `${targetBoxId}:${targetPort}`;

        if (!this.connections.has(sourceKey)) {
            this.connections.set(sourceKey, new Set());
        }

        const targets = this.connections.get(sourceKey);
        if (!targets.has(targetKey)) {
            targets.add(targetKey);
            console.log(`Connected ${sourceKey} -> ${targetKey}`);
        }
    }

    hasConnections(sourceBoxId, sourcePort) {
        const sourceKey = `${sourceBoxId}:${sourcePort}`;
        const targets = this.connections.get(sourceKey);
        return targets && targets.size > 0;
    }

    disconnect(sourceBoxId, sourcePort, targetBoxId, targetPort) {
        const sourceKey = `${sourceBoxId}:${sourcePort}`;
        const targetKey = `${targetBoxId}:${targetPort}`;

        if (this.connections.has(sourceKey)) {
            const targets = this.connections.get(sourceKey);
            targets.delete(targetKey);
            console.log(`Disconnected ${sourceKey} -> ${targetKey}`);
        }
    }

    emit(sourceBoxId, sourcePort, payload) {
        const sourceKey = `${sourceBoxId}:${sourcePort}`;
        const targets = this.connections.get(sourceKey);

        // Collect target IDs for spatial monitoring
        const targetIds = [];
        if (targets) {
            for (const targetKey of targets) {
                const [targetBoxId, targetPort] = targetKey.split(':');
                targetIds.push(targetBoxId);
            }
        }

        // Notify broadcast listeners (stateless/wireless observers like FieldBox, ProbeBox)
        // Now includes targetIds so observers can visualize "Input" events happening nearby
        if (this.broadcastListeners.size > 0) {
            for (const callback of this.broadcastListeners) {
                callback(sourceBoxId, sourcePort, payload, targetIds);
            }
        }

        if (targets) {
            for (const targetKey of targets) {
                const [targetBoxId, targetPort] = targetKey.split(':');
                const targetBox = this.boxes.get(targetBoxId);
                if (targetBox) {
                    targetBox.onEvent(targetPort, payload);

                    // Visual feedback
                    this.notifyTraffic(sourceBoxId, sourcePort, targetBoxId, targetPort);
                }
            }
        }
    }

    notifyTraffic(sourceBoxId, sourcePort, targetBoxId, targetPort) {
        // Dispatch a custom event to the managing system for UI updates (cable flashes)
        const event = new CustomEvent('loom-traffic', {
            detail: { sourceBoxId, sourcePort, targetBoxId, targetPort }
        });
        window.dispatchEvent(event);
    }

    broadcast(sourceBoxId, sourcePort, payload) {
        if (this.broadcastListeners.size > 0) {
            for (const callback of this.broadcastListeners) {
                callback(sourceBoxId, sourcePort, payload);
            }
        }
    }
}

export const globalEventBus = new EventBus();
