import { globalEventBus } from './core/EventBus.js';
import { WireManager } from './core/WireManager.js';
import { GraphManager } from './core/GraphManager.js';
import { audioContext } from './boxes/AudioBox.js';
import { ProbeBox } from './boxes/ProbeBox.js';

console.log('Loom v1.1.0');

// --- Initialization ---

// 1. Core Systems
const wireManager = new WireManager();
const graphManager = new GraphManager(wireManager);

// 2. Initial Graph (Empty)
// User starts with a blank canvas



// --- UI Integration ---

// Selection State
let selectedBoxId = null;
// --- Navigation State ---
let graphStack = []; // Array of GraphManager
let currentGraph = graphManager; // Start with root

function switchGraph(newGraph) {
    // 1. Detach current
    currentGraph.detachDOM();

    // Fail-safe: Clear all wires from SVG to prevent ghosts
    const cableLayer = document.getElementById('cable-layer');
    if (cableLayer) cableLayer.innerHTML = '';

    // 2. Switch
    currentGraph = newGraph;

    // 3. Attach new
    const workspace = document.getElementById('workspace');
    currentGraph.attachDOM(workspace);

    updateNavigationUI();
}

function updateNavigationUI() {
    const navContainer = document.getElementById('nav-container');
    if (!navContainer) return;

    navContainer.innerHTML = '';

    // "Root" button
    const rootBtn = document.createElement('button');
    rootBtn.innerText = '🏠 Root';
    rootBtn.className = 'nav-btn';
    rootBtn.onclick = () => {
        if (graphStack.length > 0) {
            const root = graphStack[0];
            graphStack = [];
            switchGraph(root);
        } else if (currentGraph !== graphManager) {
            switchGraph(graphManager);
        }
    };
    navContainer.appendChild(rootBtn);

    // Breadcrumbs
    graphStack.forEach((g, idx) => {
        const span = document.createElement('span');
        span.innerText = ' > ';
        span.style.color = '#aaa';
        span.style.alignSelf = 'center';
        navContainer.appendChild(span);

        const lvlBtn = document.createElement('button');
        lvlBtn.innerText = `📦 L${idx + 1}`;
        lvlBtn.className = 'nav-btn';
        // disabled or clickable to jump? just visual for now
        lvlBtn.disabled = true;
        navContainer.appendChild(lvlBtn);
    });

    // "Up" Button
    if (graphStack.length > 0) {
        const backBtn = document.createElement('button');
        backBtn.innerText = '⬆ Up';
        backBtn.className = 'nav-btn';
        backBtn.style.marginLeft = '10px';
        backBtn.onclick = () => {
            const parent = graphStack.pop();
            switchGraph(parent);
        };
        navContainer.appendChild(backBtn);
    }
}

// Initial Nav UI
updateNavigationUI();

// Open Nest Listener
window.addEventListener('request-open-nest', (e) => {
    const { boxId, graph } = e.detail;
    if (graph) {
        graphStack.push(currentGraph);
        switchGraph(graph);
    }
});

window.addEventListener('box-selected', (e) => {
    if (selectedBoxId) {
        const prev = currentGraph.boxes.get(selectedBoxId);
        if (prev) prev.setSelection(false);
    }

    selectedBoxId = e.detail.id;
    const curr = currentGraph.boxes.get(selectedBoxId);
    if (curr) curr.setSelection(true);
});

// Deselect on background click
document.getElementById('workspace').addEventListener('mousedown', (e) => {
    if (e.target.id === 'workspace' || e.target.id === 'cable-layer') {
        if (selectedBoxId) {
            const prev = currentGraph.boxes.get(selectedBoxId);
            if (prev) prev.setSelection(false);
            selectedBoxId = null;
        }
    }
});

// Update standard interactions to use currentGraph
// Delete Key
window.addEventListener('keydown', (e) => {
    if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedBoxId) {
            currentGraph.removeBox(selectedBoxId);
            selectedBoxId = null;
        }
    }
});

// Delete via Button
window.addEventListener('request-box-delete', (e) => {
    const id = e.detail.id;
    if (id) {
        currentGraph.removeBox(id);
        if (selectedBoxId === id) selectedBoxId = null;
    }
});


// Save Button
// --- Save / Load ---

const headerControls = document.getElementById('header-controls');
// Create a container for file actions if needed, or append to transport?
// Let's add them to the right side of transport or a new group.

const fileActions = document.createElement('div');
fileActions.style.display = 'inline-flex';
fileActions.style.gap = '5px';
fileActions.style.marginLeft = '20px';

// Clear Button
const clearBtn = document.createElement('button');
clearBtn.innerText = '🗑 Clear';
clearBtn.className = 'nav-btn';

const confirmModal = document.getElementById('confirm-modal');
const confirmYes = document.getElementById('confirm-yes-btn');
const confirmCancel = document.getElementById('confirm-cancel-btn');

clearBtn.onclick = () => {
    confirmModal.classList.remove('hidden');
};

confirmCancel.onclick = () => {
    confirmModal.classList.add('hidden');
};

confirmYes.onclick = () => {
    graphManager.stop();
    startBtn.disabled = false;
    // stopBtn.disabled = true; // Always active
    graphManager.clear();
    graphStack = [];
    switchGraph(graphManager);
    confirmModal.classList.add('hidden');
};
fileActions.appendChild(clearBtn);

// Save Button
const saveBtn = document.createElement('button');
saveBtn.innerText = '💾 Save';
saveBtn.className = 'nav-btn'; // Use same style if suitable
saveBtn.onclick = () => {
    const root = graphManager;
    const data = {
        boxes: Array.from(root.boxes.values()).map(b => b.serialize()),
        connections: Array.from(globalEventBus.connections.entries()).map(([k, v]) => ({ source: k, targets: Array.from(v) }))
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = 'loom.json';
    a.click();
    URL.revokeObjectURL(url);
};
fileActions.appendChild(saveBtn);

// Load Button
const loadBtn = document.createElement('button');
loadBtn.innerText = '📂 Load';
loadBtn.className = 'nav-btn';
const fileInput = document.createElement('input');
fileInput.type = 'file';
fileInput.accept = '.json';
fileInput.style.display = 'none';

loadBtn.onclick = () => fileInput.click();

fileInput.onchange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
        try {
            const data = JSON.parse(evt.target.result);
            graphManager.stop();
            startBtn.disabled = false; // re-enable start

            graphManager.load(data);

            // Reset to root view on load
            graphStack = [];
            switchGraph(graphManager);

        } catch (err) {
            console.error(err);
            alert('Failed to load JSON file');
        }
    };
    reader.readAsText(file);
    fileInput.value = '';
};
fileActions.appendChild(loadBtn);

// Help Button
const helpBtn = document.createElement('button');
helpBtn.innerText = '❓ Help';
helpBtn.className = 'nav-btn';
helpBtn.onclick = () => {
    document.getElementById('help-modal').classList.remove('hidden');
};
fileActions.appendChild(helpBtn);

document.body.appendChild(fileInput);

// Help Modal Logic
document.getElementById('help-close-btn').addEventListener('click', () => {
    document.getElementById('help-modal').classList.add('hidden');
});

// Close help on outside click
document.getElementById('help-modal').addEventListener('click', (e) => {
    if (e.target.id === 'help-modal') {
        e.target.classList.add('hidden');
    }
});

// Load Button
if (headerControls) {
    headerControls.appendChild(fileActions);
}

// --- Toolbox (Left Column) ---
const toolbar = document.createElement('div');
toolbar.className = 'toolbar';
toolbar.style.position = 'absolute';
toolbar.style.top = '80px';
toolbar.style.left = '10px';
toolbar.style.display = 'flex';
toolbar.style.flexDirection = 'column';
toolbar.style.gap = '8px';
toolbar.style.background = 'rgba(50, 50, 50, 0.9)';
toolbar.style.padding = '10px';
toolbar.style.borderRadius = '8px';
toolbar.style.zIndex = '200';
toolbar.style.boxShadow = '0 4px 6px rgba(0,0,0,0.3)';
toolbar.style.maxHeight = 'calc(100vh - 100px)';
toolbar.style.overflowY = 'auto';

// Tool Groups
const toolGroups = [
    {
        name: 'Sources',
        items: [
            { type: 'Clock', icon: '⏰', label: 'Clock' },
            { type: 'Note', icon: '🎵', label: 'Note' },
            { type: 'Drum', icon: '🥁', label: 'Drum' },
            { type: 'Touch', icon: '👆', label: 'Touch' }
        ]
    },
    {
        name: 'Logic',
        items: [
            { type: 'Rest', icon: '🛑', label: 'Rest' },
            { type: 'Shift', icon: '🔁', label: 'Shift' },
            { type: 'Split', icon: '➗', label: 'Split' },
            { type: 'Glyph', icon: '✪', label: 'Glyph' },
            { type: 'Nest', icon: '📦', label: 'Nest' }
        ]
    },
    {
        name: 'Effects',
        items: [
            { type: 'Texture', icon: '🌫️', label: 'Texture' },
            { type: 'Flow', icon: '🔀', label: 'Flow' },
            { type: 'Echo', icon: '🎤', label: 'Echo' }
        ]
    },
    {
        name: 'Environment',
        items: [
            { type: 'Field', icon: '📡', label: 'Field' },
            { type: 'Probe', icon: '📟', label: 'Probe' },
            { type: 'Surface', icon: '〰️', label: 'Surface' },
            { type: 'Audio Out', icon: '🔊', label: 'Audio' }
        ]
    },
    {
        name: 'IO',
        items: [
            { type: 'Clock In', icon: '📥', label: 'Clk In' },
            { type: 'Clock Out', icon: '📤', label: 'Clk Out' },
            { type: 'Note In', icon: '📥', label: 'Note In' },
            { type: 'Note Out', icon: '📤', label: 'Note Out' }
        ]
    }
];

toolGroups.forEach((group, index) => {
    // Group Container
    const groupDiv = document.createElement('div');
    groupDiv.style.borderBottom = index < toolGroups.length - 1 ? '1px solid #444' : 'none';
    groupDiv.style.padding = '4px 0'; // Tighter group padding
    groupDiv.style.marginBottom = '2px';

    // Group Label (Optional, maybe too cluttered? Let's skip text, just visual separation)

    group.items.forEach(tool => {
        const btn = document.createElement('button');
        btn.innerHTML = `${tool.icon} <span>${tool.label}</span>`;
        btn.title = `Add ${tool.type}`;

        // Button Styling (Compact Dark Mode)
        btn.style.display = 'flex';
        btn.style.alignItems = 'center';
        btn.style.gap = '6px'; // Reduced gap
        btn.style.width = '100%';
        btn.style.padding = '3px 8px'; // Much tighter padding
        btn.style.marginBottom = '2px'; // Tighter margin
        btn.style.background = '#2a2a2a';
        btn.style.border = '1px solid #444';
        btn.style.borderRadius = '3px';
        btn.style.color = '#e0e0e0';
        btn.style.cursor = 'pointer';
        btn.style.textAlign = 'left';
        btn.style.fontSize = '10px'; // Smaller font (was 13px)
        btn.style.fontFamily = 'monospace';
        btn.style.transition = 'all 0.1s ease';

        // Hover Effect
        btn.onmouseenter = () => {
            btn.style.background = '#3a3a3a';
            btn.style.borderColor = '#666';
        };
        btn.onmouseleave = () => {
            btn.style.background = '#2a2a2a';
            btn.style.borderColor = '#444';
        };

        // Click
        btn.onclick = () => {
            const centerX = window.innerWidth / 2 - 25 + (Math.random() * 40 - 20);
            const centerY = window.innerHeight / 2 - 25 + (Math.random() * 40 - 20);

            // Adjust for canvas offset
            const rect = document.getElementById('workspace').getBoundingClientRect();
            const x = centerX - rect.left;
            const y = centerY - rect.top;

            currentGraph.addBox(tool.type, x, y);
        };

        groupDiv.appendChild(btn);
    });

    toolbar.appendChild(groupDiv);
});

document.getElementById('app').appendChild(toolbar);


// --- Global Controls ---

const startBtn = document.getElementById('start-btn');
const stopBtn = document.getElementById('stop-btn');
// Ensure Stop is always active (panic button)
stopBtn.disabled = false;


startBtn.addEventListener('click', () => {
    console.log('--- Starting ---');
    if (audioContext.state === 'suspended') {
        audioContext.resume();
    }

    graphManager.start();

    startBtn.disabled = true;
    // stopBtn.disabled = false; // Always active
});

stopBtn.addEventListener('click', () => {
    console.log('--- Stopping ---');

    graphManager.stop();

    startBtn.disabled = false;
    // stopBtn.disabled = true; // Always active
});

// --- Simple Visuals (Optional: Log traffic) ---
window.addEventListener('loom-traffic', (e) => {
    // const { sourceBoxId, sourcePort, targetBoxId } = e.detail;
});

// --- Splash Screen ---
const splash = document.getElementById('splash-screen');
const splashBtn = document.getElementById('splash-ok-btn');

splashBtn.addEventListener('click', () => {
    splash.classList.add('hidden');
    // Optional: Start audio context on user gesture if not started
    if (audioContext.state === 'suspended') {
        audioContext.resume();
    }
    setTimeout(() => {
        splash.style.display = 'none';
    }, 500);
});
