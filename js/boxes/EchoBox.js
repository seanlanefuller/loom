import { Box } from '../core/Box.js';
import { globalEventBus } from '../core/EventBus.js';
import { bufferToBase64, base64ToBuffer } from '../utils/WavUtils.js';

export class EchoBox extends Box {
    constructor(id, x, y) {
        super(id, 'Echo', x, y);

        // Params
        this.playbackRate = 1.0;
        this.gain = 1.0;
        this.reverse = false;

        // Audio State
        this.audioBuffer = null; // The recorded buffer
        this.isRecording = false;
        this.recorder = null;
        this.chunks = [];

        // Constraints
        this.maxDuration = 1.0; // Seconds

        this.activeNodes = new Set();
    }

    setupPorts() {
        this.addInput('trigger');
        this.addOutput('audio'); // Internal connection
        this.addOutput('done');
    }

    createDOM() {
        // Defaults
        this.playbackRate = this.playbackRate ?? 1.0;
        this.gain = this.gain ?? 1.0;
        this.reverse = this.reverse ?? false;

        // Restore Audio if present (Async)
        if (this.audioData && !this.audioBuffer && window.audioContext) {
            base64ToBuffer(this.audioData, window.audioContext).then(buffer => {
                this.audioBuffer = buffer;
                this.updateUIState(true);
            }).catch(err => console.error("Echo Load Error", err));
        }

        const el = super.createDOM();

        // Main Container
        const container = document.createElement('div');
        container.style.padding = '5px';
        container.style.display = 'flex';
        container.style.flexDirection = 'column';
        container.style.alignItems = 'center';
        container.style.gap = '5px';

        // 1. Record Button Area
        const btnContainer = document.createElement('div');
        btnContainer.style.display = 'flex';
        btnContainer.style.gap = '5px';
        btnContainer.style.alignItems = 'center';

        const recBtn = document.createElement('button');
        recBtn.innerText = '●';
        recBtn.style.width = '40px';
        recBtn.style.height = '40px';
        recBtn.style.borderRadius = '50%';
        recBtn.style.border = 'none';
        recBtn.style.background = '#d44';
        recBtn.style.color = '#fff';
        recBtn.style.fontSize = '18px';
        recBtn.style.cursor = 'pointer';
        recBtn.style.outline = 'none';

        recBtn.onclick = () => this.toggleRecording();

        // Clear Button (Small X)
        const clearBtn = document.createElement('button');
        clearBtn.innerText = '✕';
        clearBtn.style.width = '20px';
        clearBtn.style.height = '20px';
        clearBtn.style.borderRadius = '50%';
        clearBtn.style.border = 'none';
        clearBtn.style.background = '#666';
        clearBtn.style.color = '#fff';
        clearBtn.style.fontSize = '10px';
        clearBtn.style.cursor = 'pointer';
        clearBtn.style.display = 'none'; // Hidden initially
        clearBtn.title = "Clear Recording";
        clearBtn.onclick = () => {
            if (this.isRecording) return; // Don't clear while recording
            this.audioBuffer = null;
            this._reversedBuffer = null;
            this.updateUIState(false);
        };

        this.ui = { recBtn, clearBtn };
        btnContainer.appendChild(recBtn);
        btnContainer.appendChild(clearBtn);
        container.appendChild(btnContainer);

        // 2. Waveform / Status (hidden initially)
        const status = document.createElement('div');
        status.innerText = 'Empty';
        status.style.fontSize = '10px';
        status.style.color = '#666';
        this.ui.status = status;
        container.appendChild(status);

        // 3. Controls (Rate, Gain, Reverse) - Hidden if empty
        const controls = document.createElement('div');
        controls.style.display = 'none'; // flex when active
        controls.style.flexDirection = 'column';
        controls.style.gap = '2px';
        controls.style.width = '100%';

        // Rate
        const rateRow = this.createSliderRow('Rate', 0.5, 2.0, this.playbackRate, (v) => this.playbackRate = v);
        controls.appendChild(rateRow);

        // Gain
        const gainRow = this.createSliderRow('Gain', 0.0, 1.0, this.gain, (v) => this.gain = v);
        controls.appendChild(gainRow);

        // Reverse
        const revRow = document.createElement('div');
        revRow.style.fontSize = '10px';
        const revLabel = document.createElement('label');
        revLabel.innerText = 'Reverse ';
        const revCheck = document.createElement('input');
        revCheck.type = 'checkbox';
        revCheck.checked = this.reverse;
        revCheck.onchange = (e) => {
            this.reverse = e.target.checked;
            this._reversedBuffer = null; // Invalidate cache
        };
        revRow.appendChild(revLabel);
        revRow.appendChild(revCheck);
        controls.appendChild(revRow);

        this.ui.controls = controls;
        this.ui.rateSlider = rateRow.querySelector('input');
        this.ui.gainSlider = gainRow.querySelector('input');
        this.ui.revCheck = revCheck;

        container.appendChild(controls);
        this.bodyElement.appendChild(container);

        // Check if we loaded data
        if (this.audioBuffer) {
            this.updateUIState(true);
        }

        return el;
    }

    createSliderRow(label, min, max, val, callback) {
        const row = document.createElement('div');
        row.style.display = 'flex';
        row.style.justifyContent = 'space-between';
        row.style.fontSize = '10px';
        row.style.color = '#aaa';

        const span = document.createElement('span');
        span.innerText = label;

        const input = document.createElement('input');
        input.type = 'range';
        input.min = min;
        input.max = max;
        input.step = 0.1;
        input.value = val;
        input.style.width = '60px';
        input.oninput = (e) => callback(parseFloat(e.target.value));

        row.appendChild(span);
        row.appendChild(input);
        return row;
    }

    updateUI() {
        if (!this.ui) return;
        this.ui.rateSlider.value = this.playbackRate;
        this.ui.gainSlider.value = this.gain;
        this.ui.revCheck.checked = this.reverse;

        if (this.audioBuffer) {
            this.updateUIState(true);
        }
    }

    updateUIState(hasAudio) {
        if (hasAudio) {
            this.ui.recBtn.innerText = '▶'; // Preview
            this.ui.recBtn.style.background = '#4d4';
            this.ui.recBtn.onclick = () => this.previewSound();

            if (this.ui.clearBtn) this.ui.clearBtn.style.display = 'block';

            this.ui.status.innerText = 'Ready';
            this.ui.controls.style.display = 'flex';
        } else {
            this.ui.recBtn.innerText = '●';
            this.ui.recBtn.style.background = '#d44';
            this.ui.recBtn.onclick = () => this.toggleRecording();

            if (this.ui.clearBtn) this.ui.clearBtn.style.display = 'none';

            this.ui.status.innerText = 'Empty';
            this.ui.controls.style.display = 'none';
        }
    }

    previewSound() {
        // Simulate a trigger
        this.onEvent('trigger', { duration: 500 }); // Duration ignored by implementation
    }

    // --- Recording Logic ---

    async toggleRecording() {
        if (this.isRecording) {
            this.stopRecording();
        } else {
            await this.startRecording();
        }
    }

    async startRecording() {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            this.recorder = new MediaRecorder(stream);
            this.chunks = [];
            this.isRecording = true;

            this.ui.recBtn.innerText = '■';
            this.ui.recBtn.style.background = '#f00';
            this.ui.recBtn.classList.add('flashing'); // Add CSS for this later?
            this.ui.status.innerText = 'Recording...';

            this.recorder.ondataavailable = (e) => this.chunks.push(e.data);

            this.recorder.onstop = async () => {
                this.isRecording = false;
                const blob = new Blob(this.chunks, { type: 'audio/ogg; codecs=opus' });
                this.chunks = [];

                // Decode
                const arrayBuffer = await blob.arrayBuffer();
                // We need the global context from AudioBox... or Main.
                // Assuming `window.audioContext` exists or pass it in.
                // Let's rely on `window.audioContext` for now as it's created in main.
                if (!window.audioContext) {
                    console.error("No AudioContext found");
                    return;
                }

                try {
                    const rawBuffer = await window.audioContext.decodeAudioData(arrayBuffer);
                    this.processBuffer(rawBuffer);
                } catch (e) {
                    console.error("Decode error:", e);
                    this.ui.status.innerText = "Error";
                }

                // Stop tracks
                stream.getTracks().forEach(track => track.stop());
            };

            this.recorder.start();

            // Hard Limit
            setTimeout(() => {
                if (this.isRecording) this.stopRecording();
            }, this.maxDuration * 1000);

        } catch (e) {
            console.error("Mic access denied", e);
            alert("Microphone access required to record.");
        }
    }

    stopRecording() {
        if (this.recorder && this.recorder.state !== 'inactive') {
            this.recorder.stop();
        }
    }

    processBuffer(rawBuffer) {
        this.audioBuffer = rawBuffer;
        this._reversedBuffer = null; // Clear cache
        this.updateUIState(true);
    }

    // --- Playback Logic ---

    onEvent(portName, payload) {
        if (portName === 'trigger') {
            this.flashPort('trigger', 'input');

            if (!this.audioBuffer) {
                // Done immediately if empty
                this.send('done', { time: Date.now(), duration: 0 });
                return;
            }

            // Duration calculation
            const durSeconds = this.audioBuffer.duration / (this.playbackRate || 1);
            const durMs = durSeconds * 1000;

            // Handle Reverse Buffer
            let bufferToPlay = this.audioBuffer;
            if (this.reverse) {
                if (!this._reversedBuffer && window.audioContext) {
                    const numChannels = this.audioBuffer.numberOfChannels;
                    const len = this.audioBuffer.length;
                    this._reversedBuffer = window.audioContext.createBuffer(
                        numChannels, len, this.audioBuffer.sampleRate
                    );
                    for (let i = 0; i < numChannels; i++) {
                        const ch = this.audioBuffer.getChannelData(i);
                        const revCh = this._reversedBuffer.getChannelData(i);
                        for (let j = 0; j < len; j++) {
                            revCh[j] = ch[len - 1 - j];
                        }
                    }
                }
                if (this._reversedBuffer) {
                    bufferToPlay = this._reversedBuffer;
                }
            }

            // Send to AudioBox
            this.send('audio', {
                type: 'buffer',
                buffer: bufferToPlay,
                params: {
                    rate: this.playbackRate,
                    gain: this.gain
                },
                duration: durMs
            });

            // Schedule Done signal
            setTimeout(() => {
                this.send('done', { time: Date.now(), duration: durMs });
            }, durMs);
        }
    }

    stop() {
        // Since we delegate, we can't easily stop the active node in AudioBox unless we track the ID
        // But for EchoBox, usually short samples, so maybe allowed to ring out.
        // Or send 'stop' event? No signal for that.
    }

    // --- Serialization ---

    serialize() {
        // Encode buffer to Base64
        let b64 = null;
        if (this.audioBuffer) {
            b64 = bufferToBase64(this.audioBuffer);
        }

        return {
            ...super.serialize(),
            params: {
                rate: this.playbackRate,
                gain: this.gain,
                reverse: this.reverse,
                audioData: b64
            }
        };
    }
}
