import { Box } from '../core/Box.js';
import { noteToFreq } from '../utils/MusicUtils.js';

// Simple AudioContext wrapper
// Simple AudioContext wrapper
export const audioContext = new (window.AudioContext || window.webkitAudioContext)();
window.audioContext = audioContext; // Explicitly expose for access by other modules

// Initialize Master Compressor
const compressor = audioContext.createDynamicsCompressor();
compressor.threshold.setValueAtTime(-24, audioContext.currentTime);
compressor.knee.setValueAtTime(30, audioContext.currentTime);
compressor.ratio.setValueAtTime(12, audioContext.currentTime);
compressor.attack.setValueAtTime(0.003, audioContext.currentTime);
compressor.release.setValueAtTime(0.25, audioContext.currentTime);
compressor.connect(audioContext.destination);

export class AudioBox extends Box {
    constructor(id, x, y) {
        super(id, 'Audio Out', x, y);
        this.waveform = 'sine';
        this.envelope = 'Strike';
        this.reverbAmount = 0;
        this.echoAmount = 0;
        this.volume = 0.5;

        this.activeNodes = new Set();

        this.setupAudioGraph();
    }

    setupAudioGraph() {
        this.inputNode = audioContext.createGain();

        this.volumeGain = audioContext.createGain();
        this.volumeGain.gain.value = this.volume;
        this.volumeGain.connect(this.getMasterBus());

        this.outputNode = this.volumeGain;

        // Dry path
        this.inputNode.connect(this.outputNode);

        // Reverb path
        this.reverbGain = audioContext.createGain();
        this.reverbGain.gain.value = this.reverbAmount;
        this.convolver = audioContext.createConvolver();
        this.convolver.buffer = this.createImpulse();

        this.inputNode.connect(this.reverbGain);
        this.reverbGain.connect(this.convolver);
        this.convolver.connect(this.outputNode);

        // Echo path
        this.echoGain = audioContext.createGain();
        this.echoGain.gain.value = this.echoAmount;
        this.delay = audioContext.createDelay();
        this.delay.delayTime.value = 0.3; // 300ms fixed for now
        this.feedback = audioContext.createGain();
        this.feedback.gain.value = 0.4; // Fixed feedback

        this.inputNode.connect(this.echoGain);
        this.echoGain.connect(this.delay);
        this.delay.connect(this.feedback);
        this.feedback.connect(this.delay);
        this.delay.connect(this.outputNode);
    }

    createImpulse() {
        const rate = audioContext.sampleRate;
        const length = rate * 2; // 2 seconds
        const impulse = audioContext.createBuffer(2, length, rate);
        const left = impulse.getChannelData(0);
        const right = impulse.getChannelData(1);

        for (let i = 0; i < length; i++) {
            // Decaying noise
            const n = length - i;
            const factor = Math.pow(n / length, 2); // simple quadratic decay
            left[i] = (Math.random() * 2 - 1) * factor;
            right[i] = (Math.random() * 2 - 1) * factor;
        }
        return impulse;
    }

    setupPorts() {
        this.addInput('note');
    }

    createDOM() {
        const el = super.createDOM();

        const controls = document.createElement('div');
        controls.style.padding = '5px';
        controls.style.display = 'flex';
        controls.style.flexDirection = 'column';
        controls.style.gap = '4px';

        // Waveform
        const selectWave = document.createElement('select');
        selectWave.style.fontSize = '10px';
        selectWave.style.width = '100%';
        const waves = ['sine', 'square', 'sawtooth', 'triangle', 'Timpani'];
        waves.forEach(w => {
            const opt = document.createElement('option');
            opt.value = w;
            opt.innerText = w;
            selectWave.appendChild(opt);
        });
        selectWave.value = this.waveform || 'sine';
        selectWave.onchange = (e) => {
            this.waveform = e.target.value;
        };
        controls.appendChild(selectWave);

        // Envelope
        const selectEnv = document.createElement('select');
        selectEnv.style.fontSize = '10px';
        selectEnv.style.width = '100%';
        const envs = ['Bloom', 'Fade', 'Strike', 'Breath', 'Pulse', 'Surge', 'Echo'];
        envs.forEach(e => {
            const opt = document.createElement('option');
            opt.value = e;
            opt.innerText = e;
            selectEnv.appendChild(opt);
        });
        selectEnv.value = this.envelope || 'Strike';
        selectEnv.onchange = (e) => {
            this.envelope = e.target.value;
        };
        controls.appendChild(selectEnv);

        // Articulation
        const selectArt = document.createElement('select');
        selectArt.style.fontSize = '10px';
        selectArt.style.width = '100%';
        const arts = ['Attacca', 'Portamento', 'Glissando'];
        arts.forEach(a => {
            const opt = document.createElement('option');
            opt.value = a;
            opt.innerText = a;
            selectArt.appendChild(opt);
        });
        selectArt.value = this.articulation || 'Attacca';
        selectArt.onchange = (e) => {
            this.articulation = e.target.value;
            // Reset lastFreq on mode change to prevent weird jumps? 
            // Or keep it for cool effects. Keeping it.
        };
        controls.appendChild(selectArt);

        // Reverb Slider
        const rvRow = document.createElement('div');
        rvRow.style.display = 'flex';
        rvRow.style.fontSize = '10px';
        rvRow.style.color = '#aaa';
        rvRow.innerText = 'Reverb ';
        const rvSlider = document.createElement('input');
        rvSlider.type = 'range';
        rvSlider.min = 0;
        rvSlider.max = 100;
        rvSlider.value = (this.reverbAmount !== undefined ? this.reverbAmount : 0) * 100;
        rvSlider.style.width = '60px';
        rvSlider.oninput = (e) => {
            this.reverbAmount = parseInt(e.target.value) / 100;
            this.reverbGain.gain.value = this.reverbAmount;
        };
        rvRow.appendChild(rvSlider);
        controls.appendChild(rvRow);

        // Echo Slider
        const echoRow = document.createElement('div');
        echoRow.style.display = 'flex';
        echoRow.style.fontSize = '10px';
        echoRow.style.color = '#aaa';
        echoRow.innerText = 'Echo ';
        const echoSlider = document.createElement('input');
        echoSlider.type = 'range';
        echoSlider.min = 0;
        echoSlider.max = 100;
        echoSlider.value = (this.echoAmount !== undefined ? this.echoAmount : 0) * 100;
        echoSlider.style.width = '60px';
        echoSlider.oninput = (e) => {
            this.echoAmount = parseInt(e.target.value) / 100;
            this.echoGain.gain.value = this.echoAmount;
        };
        echoRow.appendChild(echoSlider);
        controls.appendChild(echoRow);

        // Volume Slider
        const volRow = document.createElement('div');
        volRow.style.display = 'flex';
        volRow.style.fontSize = '10px';
        volRow.style.color = '#aaa';
        volRow.innerText = 'Vol ';
        const volSlider = document.createElement('input');
        volSlider.type = 'range';
        volSlider.min = 0;
        volSlider.max = 100;
        volSlider.value = (this.volume !== undefined ? this.volume : 0.5) * 100;
        volSlider.style.width = '60px';
        volSlider.oninput = (e) => {
            this.volume = parseInt(e.target.value) / 100;
            this.volumeGain.gain.value = this.volume;
        };
        volRow.appendChild(volSlider);
        controls.appendChild(volRow);

        this.ui = { selectWave, selectEnv, selectArt, rvSlider, echoSlider, volSlider };
        this.bodyElement.appendChild(controls);

        return el;
    }

    updateUI() {
        if (this.ui) {
            this.ui.selectWave.value = this.waveform;
            this.ui.selectEnv.value = this.envelope;
            this.ui.selectArt.value = this.articulation;
            this.ui.rvSlider.value = this.reverbAmount * 100;
            this.ui.echoSlider.value = this.echoAmount * 100;
            this.ui.volSlider.value = this.volume * 100;

            // Should also update audio nodes if setting data from load
            if (this.reverbGain) this.reverbGain.gain.value = this.reverbAmount;
            if (this.echoGain) this.echoGain.gain.value = this.echoAmount;
            if (this.volumeGain) this.volumeGain.gain.value = this.volume;
        }
    }

    onEvent(portName, payload) {
        super.onEvent(portName, payload);
        // console.log(`AudioBox ${this.id} received ${portName}`, payload);

        if (portName === 'note') {
            if (payload.type === 'texture') {
                this.playTexture(payload.params, payload.duration);
            } else if (payload.type === 'buffer') {
                this.playBuffer(payload.buffer, payload.params, payload.duration);
            } else if (payload.type === 'done' || (payload.velocity === 0)) {
                // Note Off logic
                this.stop(); // Simple "Kill All" for now, or fade out?
                // stop() handles fade out if implemented nicely, but currently it just disconnects.
                // TODO: Implement release envelope on stop.
            } else if (payload.pitch) {
                this.playNote(payload.pitch, payload.duration, payload.params);
            }
        }
    }

    // Helper to route to master bus
    getMasterBus() {
        return compressor; // initialized at top of file
    }

    playBuffer(buffer, params, durationMs) {
        if (!buffer || !audioContext) return;
        if (audioContext.state === 'suspended') audioContext.resume();

        const now = audioContext.currentTime;
        const source = audioContext.createBufferSource();
        source.buffer = buffer;

        // Params
        if (params && params.rate) source.playbackRate.value = params.rate;
        // params.gain ? We can use a gain node.

        const gain = audioContext.createGain();
        gain.gain.value = (params && params.gain !== undefined) ? params.gain : 1.0;

        source.connect(gain);
        gain.connect(this.inputNode);

        source.start(now);
        // source.stop? If durationMs provided, maybe stop?
        // Usually buffers play to end unless looped.
        // Let's rely on natural end unless duration is significantly shorter.
        // Or if reverse was handled by EchoBox, we just play.
    }

    playNote(noteName, durationMs, params) {
        console.log(`AudioBox playNote: ${noteName} (${typeof noteName}) dur=${durationMs}`);
        // Handle raw frequency
        let freq;
        if (typeof noteName === 'number') {
            freq = noteName;
        } else {
            const drums = ["Kick", "Snare", "Snare Roll", "Crash", "HiHat Closed", "HiHat Open", "Tom", "Woodblock", "Clap", "Timpani"];
            if (drums.includes(noteName)) {
                // If the caller passed params (like tuning), use them
                // Note: playNote signature needs params? Or we rely on 'this'?
                // Actually playNote is called by onEvent.
                // We need to update playNote signature.
                this.playDrum(noteName, durationMs, arguments[2]);
                return;
            }
            freq = noteToFreq(noteName);
        }

        if (audioContext.state === 'suspended') {
            audioContext.resume();
        }

        const now = audioContext.currentTime;

        if (this.waveform === 'Timpani') {
            // Tuned Timpani Logic
            const osc = audioContext.createOscillator();
            const gain = audioContext.createGain();
            osc.connect(gain);
            gain.connect(this.inputNode);

            osc.frequency.setValueAtTime(freq, now);
            osc.frequency.exponentialRampToValueAtTime(freq * 0.9, now + 0.1);

            // Hardcoded envelope for Timpani feel
            gain.gain.setValueAtTime(0.0, now);
            gain.gain.linearRampToValueAtTime(0.8, now + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, now + (durationMs / 1000) * 1.5);

            osc.start(now);
            osc.stop(now + (durationMs / 1000) * 2);

            this.activeNodes.add(osc);
            osc.onended = () => this.activeNodes.delete(osc);

            // Mallet Impact (Fixed pitch noise)
            const noise = audioContext.createBufferSource();
            noise.buffer = this.getNoiseBuffer();
            const filter = audioContext.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.value = 350;

            const noiseGain = audioContext.createGain();
            noiseGain.connect(this.inputNode);

            noise.connect(filter);
            filter.connect(noiseGain);

            // Scaled impact vol
            noiseGain.gain.setValueAtTime(0.6, now);
            noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

            noise.start(now);
            noise.stop(now + 0.1);

            return; // Skip standard osc logic
        }

        const osc = audioContext.createOscillator();
        const gain = audioContext.createGain();

        osc.type = this.waveform;

        // Articulation Logic
        let startFreq = freq;
        let glideTime = 0;

        if (this.articulation === 'Portamento') glideTime = 0.08; // 80ms
        else if (this.articulation === 'Glissando') glideTime = 0.4; // 400ms

        // If we have history and we want to glide
        if (this.lastFreq && glideTime > 0) {
            startFreq = this.lastFreq;
        }

        // Apply Frequency
        osc.frequency.setValueAtTime(startFreq, now);
        if (startFreq !== freq) {
            osc.frequency.exponentialRampToValueAtTime(freq, now + glideTime);
        }

        // Update history
        this.lastFreq = freq;

        osc.connect(gain);
        // Connect to internal graph instead of master
        gain.connect(this.inputNode);

        // Duration in seconds
        // If durationMs is undefined (e.g. Surface hold), we play indefinitely (max 10s safety?)
        const isInfinite = (durationMs === undefined);
        let dur = (durationMs || 2000) / 1000; // Default 2s for infinite safety if we don't handle stop explicitly

        // Base Volume
        const vol = 0.3;

        gain.gain.setValueAtTime(0, now);

        // Envelope Logic
        let stopTime = now + dur + 0.1;

        if (isInfinite) {
            // Sustain forever (until stop() called)
            gain.gain.linearRampToValueAtTime(vol, now + 0.05);
            // No decay, just hold.
            // We set stopTime to far future or handle in stop()
            stopTime = now + 100; // 100 seconds safety
        } else {
            switch (this.envelope) {
                case 'Bloom':
                    gain.gain.linearRampToValueAtTime(vol, now + dur * 0.7);
                    gain.gain.linearRampToValueAtTime(0, now + dur);
                    break;
                case 'Fade':
                    gain.gain.linearRampToValueAtTime(vol, now + dur * 0.5);
                    gain.gain.linearRampToValueAtTime(0, now + dur);
                    break;
                case 'Strike':
                    gain.gain.linearRampToValueAtTime(vol, now + 0.01);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
                    break;
                case 'Breath':
                    gain.gain.linearRampToValueAtTime(vol, now + dur * 0.3);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
                    break;
                case 'Pulse':
                    gain.gain.linearRampToValueAtTime(vol, now + 0.02);
                    gain.gain.setValueAtTime(vol, now + dur - 0.02);
                    gain.gain.linearRampToValueAtTime(0, now + dur);
                    break;
                case 'Surge':
                    gain.gain.setValueAtTime(0.01, now);
                    gain.gain.exponentialRampToValueAtTime(vol, now + dur);
                    gain.gain.linearRampToValueAtTime(0, now + dur + 0.05);
                    stopTime = now + dur + 0.1;
                    break;
                case 'Echo':
                    gain.gain.linearRampToValueAtTime(vol, now + 0.01);
                    gain.gain.setValueAtTime(vol, now + dur * 0.5);
                    const tail = 0.6;
                    gain.gain.exponentialRampToValueAtTime(0.001, now + dur + tail);
                    stopTime = now + dur + tail + 0.1;
                    break;
                default:
                    gain.gain.linearRampToValueAtTime(vol, now + 0.01);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
                    break;
            }
        }

        osc.start(now);
        osc.stop(stopTime);

        this.activeNodes.add(osc);
        // We should also track logic to remove on stop?
        // osc.onended clears it.
        osc.onended = () => this.activeNodes.delete(osc);
    }

    playDrum(instrument, durationMs, params) {
        if (audioContext.state === 'suspended') audioContext.resume();
        const now = audioContext.currentTime;

        const noiseBuffer = this.getNoiseBuffer();
        // Use internal graph
        const output = this.inputNode;

        if (instrument === "Kick") {
            const osc = audioContext.createOscillator();
            const gain = audioContext.createGain();
            osc.connect(gain);
            gain.connect(output);

            osc.frequency.setValueAtTime(150, now);
            osc.frequency.exponentialRampToValueAtTime(0.01, now + 0.5);

            gain.gain.setValueAtTime(0.8, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);

            osc.start(now);
            osc.stop(now + 0.5);
        }
        else if (instrument === "Snare") {
            this.triggerSnare(now, 1.0);
        }
        else if (instrument === "Snare Roll") {
            const dur = (durationMs || 500) / 1000;
            const step = 0.06; // 60ms Interval (~16Hz)

            // Loop for duration
            for (let t = 0; t < dur; t += step) {
                // Vary velocity for human feel
                const vel = 0.3 + Math.random() * 0.2;
                this.triggerSnare(now + t, vel);
            }
        }
        else if (instrument === "Crash") {
            // 1. Metallic Ring (Multiple Square Waves)
            const ratios = [1, 1.45, 1.9, 2.5, 3.2, 4.1];
            const baseFreq = 300;
            const ringGain = audioContext.createGain();
            ringGain.connect(output);

            ratios.forEach(r => {
                const osc = audioContext.createOscillator();
                osc.type = 'square';
                osc.frequency.value = baseFreq * r;
                osc.connect(ringGain);
                osc.start(now);
                osc.stop(now + 2.0);
            });

            // Ring Env
            ringGain.gain.setValueAtTime(0.3, now);
            ringGain.gain.exponentialRampToValueAtTime(0.001, now + 1.5);

            // 2. Noise Wash (High Pass)
            const noise = audioContext.createBufferSource();
            noise.buffer = noiseBuffer;

            const filter = audioContext.createBiquadFilter();
            filter.type = 'highpass';
            filter.frequency.value = 2000;

            const nGain = audioContext.createGain();
            nGain.gain.setValueAtTime(0.8, now);
            nGain.gain.exponentialRampToValueAtTime(0.001, now + 2.5); // Long tail

            noise.connect(filter);
            filter.connect(nGain);
            nGain.connect(output);

            noise.start(now);
            noise.stop(now + 2.5);
        }
        else if (instrument.startsWith("HiHat")) {
            const noise = audioContext.createBufferSource();
            noise.buffer = noiseBuffer;

            const filter = audioContext.createBiquadFilter();
            filter.type = 'highpass';
            filter.frequency.value = 7000;

            const gain = audioContext.createGain();

            noise.connect(filter);
            filter.connect(gain);
            gain.connect(output);

            gain.gain.setValueAtTime(0.6, now);
            if (instrument === "HiHat Open") {
                gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
            } else {
                gain.gain.exponentialRampToValueAtTime(0.01, now + 0.05);
            }

            noise.start(now);
        }
        else if (instrument === "Tom") {
            const osc = audioContext.createOscillator();
            const gain = audioContext.createGain();
            osc.connect(gain);
            gain.connect(output);

            osc.frequency.setValueAtTime(200, now);
            osc.frequency.exponentialRampToValueAtTime(80, now + 0.3);

            gain.gain.setValueAtTime(0.6, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

            osc.start(now);
            osc.stop(now + 0.4);
        }
        else if (instrument === "Woodblock") {
            const osc = audioContext.createOscillator();
            const gain = audioContext.createGain();
            osc.type = 'sine';
            osc.connect(gain);
            gain.connect(output);

            osc.frequency.setValueAtTime(800, now);

            gain.gain.setValueAtTime(0.8, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

            osc.start(now);
            osc.stop(now + 0.1);
        }
        else if (instrument === "Clap") {
            const noise = audioContext.createBufferSource();
            noise.buffer = noiseBuffer;
            const filter = audioContext.createBiquadFilter();
            filter.type = 'bandpass';
            filter.frequency.value = 1500;
            filter.Q.value = 1;

            const gain = audioContext.createGain();
            noise.connect(filter);
            filter.connect(gain);
            gain.connect(output);

            gain.gain.setValueAtTime(0.5, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

            noise.start(now);
            noise.stop(now + 0.15);
        }
        else if (instrument === "Timpani") {
            // Timpani: Low freq sine with pitch drop + mallet thud
            const osc = audioContext.createOscillator();
            const gain = audioContext.createGain();
            osc.connect(gain);
            gain.connect(output);

            let freq = 130;
            if (params && params.tuning) {
                freq = noteToFreq(params.tuning);
            }

            // Adjust for very low notes? No, stick to raw.

            osc.frequency.setValueAtTime(freq, now);
            osc.frequency.exponentialRampToValueAtTime(freq * 0.9, now + 0.1);

            gain.gain.setValueAtTime(0.0, now);
            gain.gain.linearRampToValueAtTime(0.8, now + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);

            osc.start(now);
            osc.stop(now + 1.2);

            osc.stop(now + 1.2);

            this.activeNodes.add(osc);
            osc.onended = () => this.activeNodes.delete(osc);

            // Mallet Impact
            const noise = audioContext.createBufferSource();
            noise.buffer = this.getNoiseBuffer();
            const filter = audioContext.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.value = 350;

            const noiseGain = audioContext.createGain();

            noise.connect(filter);
            filter.connect(noiseGain);
            noiseGain.connect(output);

            noiseGain.gain.setValueAtTime(0.6, now);
            noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

            noise.start(now);
            noise.stop(now + 0.1);
        }
    }

    triggerSnare(time, velocity = 1.0) {
        if (!audioContext) return;
        const noiseBuffer = this.getNoiseBuffer();
        const output = this.inputNode;

        // Noise
        const noise = audioContext.createBufferSource();
        noise.buffer = noiseBuffer;
        const noiseGain = audioContext.createGain();
        noise.connect(noiseGain);
        noiseGain.connect(output);

        noiseGain.gain.setValueAtTime(0.8 * velocity, time);
        noiseGain.gain.exponentialRampToValueAtTime(0.01, time + 0.2);
        noise.start(time);

        // Tone
        const osc = audioContext.createOscillator();
        const gain = audioContext.createGain();
        osc.type = 'triangle';
        osc.connect(gain);
        gain.connect(output);
        osc.frequency.setValueAtTime(250, time);
        gain.gain.setValueAtTime(0.3 * velocity, time);
        gain.gain.exponentialRampToValueAtTime(0.01, time + 0.1);
        osc.start(time);
        osc.stop(time + 0.2);
    }

    playTexture(params, durationMs) {
        if (audioContext.state === 'suspended') audioContext.resume();

        const now = audioContext.currentTime;
        const dur = durationMs / 1000;
        const master = audioContext.createGain();

        // Connect to internal graph for effects
        master.connect(this.inputNode);

        // Envelope
        master.gain.setValueAtTime(0, now);

        const shape = params.shape || 'Decay';
        const type = params.textureType || 'Grit';
        const density = (params.density !== undefined) ? params.density : 0.5;
        const color = (params.color !== undefined) ? params.color : 0.5;
        const motion = (params.motion !== undefined) ? params.motion : 0.5;

        // Chimes - Early Return Logic
        if (type === 'Chimes') {
            // Master was initialized to 0, so we must open it for Chimes 
            master.gain.setValueAtTime(1.0, now);

            const baseFreq = 200 + color * 2000;
            const count = 1 + Math.floor(density * 5);

            for (let i = 0; i < count; i++) {
                const delay = (i === 0) ? 0 : Math.random() * (dur * 0.5);
                const output = audioContext.createGain();
                output.connect(master);

                const osc = audioContext.createOscillator();
                const mod = audioContext.createOscillator();
                const modGain = audioContext.createGain();

                const ratios = [1, 1.414, 1.732, 2.0, 2.7, 3.14];
                const ratio = ratios[i % ratios.length] + (Math.random() - 0.5) * motion;

                osc.frequency.setValueAtTime(baseFreq * ratio, now + delay);
                osc.type = (color > 0.7) ? 'sine' : 'triangle';

                mod.frequency.setValueAtTime(baseFreq * ratio * 2.5, now + delay);
                modGain.gain.setValueAtTime(baseFreq * ratio * motion * 2, now + delay);

                mod.connect(modGain);
                modGain.connect(osc.frequency);
                osc.connect(output);

                output.gain.setValueAtTime(0, now + delay);
                // Declare attack and release with default values, they will be set by the shape switch
                let attack = 0.01;
                let release = 0.1;
                output.gain.linearRampToValueAtTime(1.0 / count, now + delay + attack);
                output.gain.exponentialRampToValueAtTime(0.001, now + delay + dur * 1.5);

                osc.start(now + delay);
                mod.start(now + delay);

                this.activeNodes.add(osc);
                this.activeNodes.add(mod);

                osc.onended = () => {
                    this.activeNodes.delete(osc);
                    this.activeNodes.delete(mod);
                };

                const stopTime = now + delay + dur * 2;
                osc.stop(stopTime);
                mod.stop(stopTime);
            }

            setTimeout(() => {
                master.disconnect();
            }, (dur * 2) * 1000 + 100);
            return;
        }

        // Declare attack and release with default values, they will be set by the shape switch
        let attack = 0.01;
        let release = 0.1;

        // Shape logic (Restored)
        switch (shape) {
            case 'Impulse': attack = 0.005; release = 0.1; break;
            case 'Swell': attack = dur * 0.6; release = dur * 0.4; break;
            case 'Decay': attack = 0.01; release = dur * 1.5; break;
            case 'Flutter': attack = 0.1; release = 0.1; break;
        }

        // Source generation based on Type (Restored)
        let source;
        const filter = audioContext.createBiquadFilter();

        if (type === 'Grit' || type === 'Static') {
            source = this.createNoise(true);
        } else if (type === 'Silk' || type === 'Wind') {
            source = this.createNoise(false);
        } else if (type === 'Grain') {
            source = this.createNoise(true);
        } else if (type === 'Scrape') {
            source = this.createNoise(true);
        }

        // Filtering
        if (type === 'Wind') {
            filter.type = 'bandpass';
            filter.Q.value = 2 + density * 5;
        } else if (type === 'Silk') {
            filter.type = 'lowpass';
            filter.Q.value = 0.5;
        } else if (type === 'Grit') {
            filter.type = 'highpass';
            filter.Q.value = 1;
        } else {
            filter.type = 'bandpass';
        }

        // Color maps to Freq
        const minFreq = 100;
        const maxFreq = 8000;
        const targetFreq = minFreq + (maxFreq - minFreq) * color;
        filter.frequency.setValueAtTime(targetFreq, now);

        // Motion automation
        if (motion > 0) {
            // Simple drift for now
            filter.frequency.exponentialRampToValueAtTime(
                Math.max(100, targetFreq * (1 + (Math.random() - 0.5) * motion)),
                now + dur
            );
        }

        source.connect(filter);

        // Grain/Flutter Logic (Amplitude modulation)
        const densityGain = audioContext.createGain();
        if (type === 'Grain' || shape === 'Flutter') {
            const lfo = audioContext.createOscillator();
            lfo.frequency.value = (type === 'Grain') ? (5 + density * 20) : (4 + density * 8);
            lfo.type = (type === 'Grain') ? 'sawtooth' : 'sine';
            const lfoGain = audioContext.createGain();
            lfoGain.gain.value = 0.5; // Depth

            lfo.connect(lfoGain);
            lfoGain.connect(densityGain.gain);
            densityGain.gain.setValueAtTime(0.5, now); // Bias

            lfo.start(now);
            lfo.stop(now + dur + release);
        } else {
            densityGain.gain.value = 1.0;
        }

        filter.connect(densityGain);
        densityGain.connect(master);

        // Master Envelope
        if (shape === 'Swell') {
            master.gain.linearRampToValueAtTime(1.0, now + attack);
            master.gain.linearRampToValueAtTime(0.001, now + attack + release);
        } else {
            master.gain.setValueAtTime(0, now);
            master.gain.linearRampToValueAtTime(1.0, now + attack);
            master.gain.exponentialRampToValueAtTime(0.001, now + attack + release);
        }

        source.start(now);
        this.activeNodes.add(source);
        source.onended = () => this.activeNodes.delete(source);

        source.stop(now + dur + release);

        // Use timeout to disconnect nodes - simple gc
        setTimeout(() => {
            master.disconnect();
        }, (dur + release) * 1000 + 100);
    }

    createNoise(isWhite = true) {
        // ... handled by getNoiseBuffer for white, but let's implement the pink noise or reuse
        // For simplicity, reusing getNoiseBuffer which is white. 
        // If we want pink, we need a separate buffer or real-time filter. 
        // Let's stick to white for now or standard buffer to keep it simple as copied from TextureBox
        // Actually TextureBox had specific generation logic. Let's create a helper for that.

        const bufferSize = audioContext.sampleRate * 2;
        const buffer = audioContext.createBuffer(1, bufferSize, audioContext.sampleRate);
        const data = buffer.getChannelData(0);

        if (isWhite) {
            for (let i = 0; i < bufferSize; i++) {
                data[i] = Math.random() * 2 - 1;
            }
        } else {
            // Pinkish
            let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
            for (let i = 0; i < bufferSize; i++) {
                const white = Math.random() * 2 - 1;
                b0 = 0.99886 * b0 + white * 0.0555179;
                b1 = 0.99332 * b1 + white * 0.0750759;
                b2 = 0.96900 * b2 + white * 0.1538520;
                b3 = 0.86650 * b3 + white * 0.3104856;
                b4 = 0.55000 * b4 + white * 0.5329522;
                b5 = -0.7616 * b5 - white * 0.0168981;
                data[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
                data[i] *= 0.11;
                b6 = white * 0.115926;
            }
        }

        const node = audioContext.createBufferSource();
        node.buffer = buffer;
        node.loop = true;
        return node;
    }

    getNoiseBuffer() {
        if (!this.noiseBuffer) {
            const bufferSize = audioContext.sampleRate * 2; // 2 seconds
            const buffer = audioContext.createBuffer(1, bufferSize, audioContext.sampleRate);
            const data = buffer.getChannelData(0);
            for (let i = 0; i < bufferSize; i++) {
                data[i] = Math.random() * 2 - 1;
            }
            this.noiseBuffer = buffer;
        }
        return this.noiseBuffer;
    }

    serialize() {
        return {
            ...super.serialize(),
            params: {
                waveform: this.waveform,
                envelope: this.envelope,
                articulation: this.articulation,
                reverbAmount: this.reverbAmount,
                echoAmount: this.echoAmount,
                volume: this.volumechoAmount,
                volume: this.volume
            }
        };
    }

    stop() {
        this.activeNodes.forEach(node => {
            try {
                node.stop();
                node.disconnect();
            } catch (e) {
                // Ignore if already stopped
            }
        });
        this.activeNodes.clear();
    }
    playBuffer(buffer, params, durationMs) {
        if (!buffer || !audioContext) return;
        if (audioContext.state === 'suspended') audioContext.resume();

        const now = audioContext.currentTime;
        const source = audioContext.createBufferSource();
        source.buffer = buffer;

        // Params
        if (params.rate !== undefined) source.playbackRate.value = params.rate;

        const gainNode = audioContext.createGain();
        gainNode.gain.value = params.gain !== undefined ? params.gain : 1.0;

        source.connect(gainNode);
        gainNode.connect(this.inputNode);

        source.start(now);

        // Tracking
        this.activeNodes.add(source);
        source.onended = () => this.activeNodes.delete(source);
    }
    dispose() {
        this.stop();

        // Disconnect from master
        if (this.outputNode) {
            this.outputNode.disconnect();
        }

        // Disconnect internal graph to aid GC
        if (this.inputNode) this.inputNode.disconnect();
        if (this.reverbGain) this.reverbGain.disconnect();
        if (this.convolver) this.convolver.disconnect();
        if (this.echoGain) this.echoGain.disconnect();
        if (this.delay) this.delay.disconnect();
        if (this.feedback) this.feedback.disconnect();
    }
}
