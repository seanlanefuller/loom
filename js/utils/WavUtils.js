// Simple WAV Encoder/Decoder for AudioBuffer persistence

export function bufferToBase64(audioBuffer) {
    const wav = encodeWAV(audioBuffer);
    const binary = String.fromCharCode(...new Uint8Array(wav));
    return btoa(binary);
}

export async function base64ToBuffer(b64, audioContext) {
    const binary = atob(b64);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return await audioContext.decodeAudioData(bytes.buffer);
}

function encodeWAV(audioBuffer) {
    const numChannels = 1; // Force Mono for size
    const sampleRate = 22050; // Downsample for size

    // Resample/Mixdown logic could go here, but for simplicity:
    // We just take the first channel and decimate if needed, or just let AudioContext decode handle it?
    // Actually, to save space we MUST downsample. 
    // Let's keep it simple: Write raw float32 to PCM 16-bit at current rate, then the browser gzip might help? 
    // No, Base64 increases size. 
    // Let's implement a quick mono downsampler.

    const sourceData = audioBuffer.getChannelData(0);
    const oldRate = audioBuffer.sampleRate;
    const ratio = oldRate / sampleRate;
    const newLength = Math.floor(sourceData.length / ratio);
    const result = new Int16Array(newLength);

    for (let i = 0; i < newLength; i++) {
        const idx = Math.floor(i * ratio);
        // Simple nearest neighbor or linear interpolation
        const s = Math.max(-1, Math.min(1, sourceData[idx]));
        result[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
    }

    const buffer = new ArrayBuffer(44 + result.byteLength);
    const view = new DataView(buffer);

    /* RIFF identifier */
    writeString(view, 0, 'RIFF');
    /* RIFF chunk length */
    view.setUint32(4, 36 + result.byteLength, true);
    /* RIFF type */
    writeString(view, 8, 'WAVE');
    /* format chunk identifier */
    writeString(view, 12, 'fmt ');
    /* format chunk length */
    view.setUint32(16, 16, true);
    /* sample format (raw) */
    view.setUint16(20, 1, true);
    /* channel count */
    view.setUint16(22, numChannels, true);
    /* sample rate */
    view.setUint32(24, sampleRate, true);
    /* byte rate (sample rate * block align) */
    view.setUint32(28, sampleRate * 2, true);
    /* block align (channel count * bytes per sample) */
    view.setUint16(32, numChannels * 2, true);
    /* bits per sample */
    view.setUint16(34, 16, true);
    /* data chunk identifier */
    writeString(view, 36, 'data');
    /* data chunk length */
    view.setUint32(40, result.byteLength, true);

    // Write PCM
    const offset = 44;
    for (let i = 0; i < result.length; i++) {
        view.setInt16(offset + (i * 2), result[i], true);
    }

    return buffer;
}

function writeString(view, offset, string) {
    for (let i = 0; i < string.length; i++) {
        view.setUint8(offset + i, string.charCodeAt(i));
    }
}
