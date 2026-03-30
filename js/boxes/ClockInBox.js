import { Box } from '../core/Box.js';

export class ClockInBox extends Box {
    constructor(id, x, y) {
        super(id, 'Clock In', x, y);
    }

    setupPorts() {
        // Internal side: It acts as a source, so it has an Output.
        // It receives data from the 'outside' world invisibly.
        this.addOutput('clock');
    }

    // Called by the NestBox when the external port triggers
    trigger(payload) {
        this.send('clock', payload);
    }
}
