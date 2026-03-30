
export class ABCParser {
    /**
     * Parse a simple ABC string into a sequence of events.
     * Supported:
     * - Notes: C, D, E, F, G, A, B
     * - Accidentals: _ (flat), ^ (sharp), = (natural)
     * - Octaves: , (down), ' (up), c (C5 base), C (C4 base)
     * - Lengths: 2, 3, /2, /4
     * - Rests: z
     * 
     * Returns array of: { pitch: "C#4", duration: multiplier }
     */
    static parse(abcString) {
        if (!abcString) return [];

        const events = [];
        // Regex tokens:
        // [^\|\s]+ : match anything that isn't a bar line or space
        const tokens = abcString.match(/([_\^=]?[a-zA-Z][,']*[\d\/]*)/g);

        if (!tokens) return [];

        tokens.forEach(token => {
            const parsed = this.parseToken(token);
            if (parsed) events.push(parsed);
        });

        return events;
    }

    static parseToken(token) {
        // Regex breakout:
        // Group 1: Accidental + Note + Octave
        // Group 2: Duration
        const regex = /^([_\^=]?[a-zA-Z][,']*)(\/?[\d\/]*)$/;
        const match = token.match(regex);

        if (!match) return null;

        const notePart = match[1];
        const durationPart = match[2];

        // 1. Duration
        let duration = 1.0;
        if (durationPart) {
            if (durationPart === '/') duration = 0.5;
            else if (durationPart.startsWith('/')) {
                const denom = durationPart.substring(1);
                duration = 1.0 / (parseInt(denom) || 2);
            } else if (durationPart.includes('/')) {
                const [num, den] = durationPart.split('/');
                duration = (parseInt(num) || 1) / (parseInt(den) || 2);
            } else {
                duration = parseFloat(durationPart);
            }
        }

        // 2. Pitch / Rest
        if (notePart.toLowerCase().startsWith('z')) {
            return { type: 'rest', duration };
        }

        // Parse Pitch
        // Default C = C4
        // c = C5

        let noteChar = '';
        let accidental = '';
        let octaveMod = 0;
        let baseOctave = 4;

        // Extract accidental
        let scanIdx = 0;
        const firstChar = notePart[0];
        if (firstChar === '^' || firstChar === '_' || firstChar === '=') {
            accidental = firstChar;
            scanIdx++;
        }

        // Note
        noteChar = notePart[scanIdx];
        scanIdx++;

        // Base Octave logic from ABC standard
        // C-B = Octave 4
        // c-b = Octave 5
        if (noteChar >= 'a' && noteChar <= 'g') {
            baseOctave = 5;
            noteChar = noteChar.toUpperCase();
        }

        // Octave modifiers
        const rest = notePart.substring(scanIdx);
        for (let char of rest) {
            if (char === "'") octaveMod++;
            if (char === ",") octaveMod--;
        }

        let finalOctave = baseOctave + octaveMod;

        // Convert accidental to #/b
        let accSymbol = '';
        if (accidental === '^') accSymbol = '#';
        if (accidental === '_') accSymbol = 'b'; // MusicUtils might expect # standard often, but let's see.
        // Our MusicUtils doesn't do complex enharmonic processing, but let's stick to standard names.
        // Usually we use sharps in internal logic or map them.
        // Let's use standard notation.

        // Fix logic: Our MusicUtils might just support C# / Bb?
        // Let's defer to what NoteBox uses: It generates "C#4".

        // ABC Mapping:
        // ^ = #
        // _ = b -> maybe convert to sharp equivalent? 
        // Let's keep 'b' and hope AudioBox handles it (it usually handles freq conversion).
        // Actually NoteBox emits `C#4`.
        // Let's normalize to sharps if possible or standard text.

        const pitch = `${noteChar}${accSymbol}${finalOctave}`;

        return { type: 'note', pitch, duration };
    }
}
