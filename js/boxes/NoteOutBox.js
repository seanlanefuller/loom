import { Box } from '../core/Box.js';

export class NoteOutBox extends Box {
    constructor(id, x, y) {
        super(id, 'Note Out', x, y);
    }

    setupPorts() {
        this.addInput('note');
    }

    onEvent(portName, payload) {
        super.onEvent(portName, payload);
        if (portName === 'note') {
            if (this.onOutput) {
                this.onOutput(payload);
            }
        }
    }
}
