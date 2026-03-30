import { Box } from '../core/Box.js';

export class ClockOutBox extends Box {
    constructor(id, x, y) {
        super(id, 'Clock Out', x, y);
    }

    setupPorts() {
        // Internal side: It acts as a sink, so it has an Input.
        this.addInput('clock');
    }

    onEvent(portName, payload) {
        super.onEvent(portName, payload);
        if (portName === 'clock') {
            // Dispatch a special event that the Parent NestBox listens to
            // We use a custom DOM event or EventBus event targeted at the parent.
            // For simplicity, let's use the global window event that the parent catches,
            // or better: The NestBox itself registers a listener on this specific box ID via EventBus?
            // Actually, let's just emit a standard global event tagged "nested-output"

            // NOTE: The NestBox logic will likely intercept typical "send" or we need a way to bubble up.
            // Let's defer exact routing logic to the NestBox implementation, but here we just
            // acknowledge receipt.

            if (this.onOutput) {
                this.onOutput(payload);
            }
        }
    }
}
