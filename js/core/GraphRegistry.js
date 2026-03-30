import { ClockBox } from '../boxes/ClockBox.js';
import { NoteBox } from '../boxes/NoteBox.js';
import { AudioBox } from '../boxes/AudioBox.js';
import { RestBox } from '../boxes/RestBox.js';
import { DrumBox } from '../boxes/DrumBox.js';
import { ShiftBox } from '../boxes/ShiftBox.js';
import { SplitBox } from '../boxes/SplitBox.js';
import { ABCBox } from '../boxes/ABCBox.js';
import { TouchBox } from '../boxes/TouchBox.js';
import { NestBox } from '../boxes/NestBox.js';
import { ClockInBox } from '../boxes/ClockInBox.js';
import { ClockOutBox } from '../boxes/ClockOutBox.js';
import { NoteInBox } from '../boxes/NoteInBox.js';
import { NoteOutBox } from '../boxes/NoteOutBox.js';
import { TextureBox } from '../boxes/TextureBox.js';
import { EchoBox } from '../boxes/EchoBox.js';
import { FlowBox } from '../boxes/FlowBox.js';
import { FieldBox } from '../boxes/FieldBox.js';
import { ProbeBox } from '../boxes/ProbeBox.js';
import { SurfaceBox } from '../boxes/SurfaceBox.js';

export const GraphRegistry = {
    types: {
        'Clock': ClockBox,
        'Texture': TextureBox,
        'Echo': EchoBox,
        'Flow': FlowBox,
        'Field': FieldBox,
        'Probe': ProbeBox,
        'Surface': SurfaceBox,
        'Note': NoteBox,
        'Audio Out': AudioBox,
        'Rest': RestBox,
        'Drum': DrumBox,
        'Shift': ShiftBox,
        'Split': SplitBox,
        'Glyph': ABCBox,
        'Touch': TouchBox,
        'Nest': NestBox,
        'Clock In': ClockInBox,
        'Clock Out': ClockOutBox,
        'Note In': NoteInBox,
        'Note Out': NoteOutBox
    },

    create(type, id, x, y) {
        const ClassRef = this.types[type];
        if (ClassRef) {
            return new ClassRef(id, x, y);
        }
        console.warn(`Unknown box type: ${type}`);
        return null;
    }
};
