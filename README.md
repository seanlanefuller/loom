# Loom

**Loom** is an experimental, web-based music system where sound and structure are created by **connecting musical behaviors together**, not by arranging clips on a timeline.

It is intentionally **not a DAW**.

In Loom, music emerges from **flow, interaction, and state**.

---

## What Is Loom?

Loom is a **graph-based musical environment** built with plain **HTML, CSS, and JavaScript**.

You create music by placing and wiring together *boxes*. Each box represents a musical behavior—such as a clock, a note generator, a looper, or an improvisor. Boxes communicate using simple musical events rather than audio streams.

There is:

* No timeline
* No tracks
* No piano roll
* No undo-centric workflow

Music happens *now*.

---

## Core Ideas

* **Flow over editing** – music is shaped by interaction, not arrangement
* **Events over audio** – boxes exchange musical intent, not sound
* **Stateful behavior** – boxes remember, react, and evolve
* **Strong constraints** – simplicity enables depth

---

## The Box Interface

Every box—simple or complex—shares the same external interface:

| Port     | Direction | Meaning                        |
| -------- | --------- | ------------------------------ |
| Click In | Input     | Timing / pulse / trigger       |
| Note In  | Input     | Incoming musical events        |
| Note Out | Output    | Generated or transformed notes |
| Done Out | Output    | Completion / phrase boundary   |

This fixed interface allows boxes to be **replaced, nested, and reused**.

---

## Events

Loom uses a small set of discrete events:

* **Click** – timing or trigger events
* **Note** – symbolic musical intent (pitch, duration, velocity, etc.)
* **Done** – signals that a musical action or phrase has completed

All connections operate on these events.

---

## Current Prototype

The current prototype is intentionally small and focused. It demonstrates:

* A clock block with adjustable BPM
* A note block that emits notes after a set number of pulses
* An audio output block that plays incoming notes
* Start / Stop control
* Live parameter adjustment while running

The prototype is implemented as a **single HTML file** and runs entirely in the browser.

---

## Planned Features

Loom is being developed incrementally. Planned additions include:

* Interactive graphical wiring
* Multiple instances of each block type
* Visual feedback on ports and boxes
* Nestable (compound) boxes
* Saving and loading graphs
* A growing library of musical boxes

See the design document for a phased roadmap.

---

## What Loom Is Not

* Not a traditional DAW
* Not a sequencer
* Not a general-purpose visual programming language
* Not optimized for perfect or repeatable results

Loom favors **listening, discovery, and emergence** over precision editing.

---

## Philosophy

> What kind of music appears when we stop pretending time can be rewound?

Loom is an experiment to explore that question.

---

## Status

Loom is an early-stage experimental project.

Expect:

* Rough edges
* Rapid iteration
* Strong opinions

That is intentional.

---

## License

TBD

---

*Loom — a place to weave musical behavior.*
