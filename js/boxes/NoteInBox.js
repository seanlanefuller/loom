import { Box } from '../core/Box.js';

export class NoteInBox extends Box {
    constructor(id, x, y) {
        super(id, 'Note In', x, y);
    }

    setupPorts() {
        this.addOutput('note');
    }

    trigger(payload) {
        this.send('note', payload);
    }
}
