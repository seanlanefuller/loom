export const NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]; // 12 semitones
export const SEMITONES = {
    "C": -9, "C#": -8, "Db": -8, "D": -7, "D#": -6, "Eb": -6,
    "E": -5, "F": -4, "F#": -3, "Gb": -3, "G": -2, "G#": -1, "Ab": -1,
    "A": 0, "A#": 1, "Bb": 1, "B": 2
};

export function parseNote(noteStr) {
    const regex = /^([A-G][#b]?)(-?\d+)$/;
    const match = noteStr.match(regex);
    if (!match) return null;
    return {
        note: match[1],
        octave: parseInt(match[2])
    };
}

export function noteToFreq(noteStr) {
    const parsed = parseNote(noteStr);
    if (!parsed) return 440; // Default

    const base = SEMITONES[parsed.note];
    if (base === undefined) return 440;

    // A4 = 440Hz -> base=0, octave=4
    const totalSemitones = base + (parsed.octave - 4) * 12;
    return 440 * Math.pow(2, totalSemitones / 12);
}

export function transposeNote(noteStr, semitoneShift) {
    const parsed = parseNote(noteStr);
    if (!parsed) return noteStr;

    // Use specific note list for reconstruction to align sharps
    const noteMap = {
        "C": 0, "C#": 1, "Db": 1, "D": 2, "D#": 3, "Eb": 3,
        "E": 4, "F": 5, "F#": 6, "Gb": 6, "G": 7, "G#": 8, "Ab": 8,
        "A": 9, "A#": 10, "Bb": 10, "B": 11
    };

    // Convert current note to absolute index (0 = C0)
    // C0 is arbitrary base. Let's say C4 is index 48?
    // Let's just do semitones from C0.

    let currentVal = noteMap[parsed.note];
    if (currentVal === undefined) return noteStr;

    let totalVal = currentVal + (parsed.octave + 1) * 12; // +1 to handle negative octaves easily? Standard MIDI uses C-1

    totalVal += semitoneShift;

    const newOctave = Math.floor(totalVal / 12) - 1;
    const newNoteIdx = totalVal % 12;
    // Handle negative modulo if needed (JS % can be negative)
    // totalVal could be negative if shifting way down.
    // Let's ensure totalVal is positive for modulo.

    // Safer math:
    // Base A4 = 69 (MIDI).
    // Let's use MIDI numbers.
    // A4(69) = 0 semitones in our map? No.
    // Our map: A=9, Oct=4.
    // 9 + (4+1)*12 = 9 + 60 = 69. Matches MIDI if we use -1 as base octave.

    const midi = currentVal + (parsed.octave + 1) * 12 + semitoneShift;

    const outOctave = Math.floor(midi / 12) - 1;
    let outNoteIdx = midi % 12;
    if (outNoteIdx < 0) outNoteIdx += 12;

    const outNote = NOTES[outNoteIdx];

    return `${outNote}${outOctave}`;
}
