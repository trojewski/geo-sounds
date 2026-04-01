# Geo Sounds – Hover-to-Play Sound Effects

A minimal web interface for creating a small soundboard of effects that play when the user hovers over a central button.

## Features

- Record audio from the microphone (with permission) and save as sound effects.
- Upload multiple audio files (`.wav`, `.mp3`, etc.) from your device.
- Manage clips in a sidebar: select exactly one at a time, or delete / clear them.
- Hover over the glowing central button to play the currently selected sound through your default audio output.

## Running the interface

No build tools or external dependencies are required.

1. Open `index.html` directly in a modern browser (Chrome, Edge, or recent Firefox / Safari).
2. To use microphone recording, you may need to:
   - Run from `http://` / `https://` (for example, via a simple local server), and
   - Grant microphone access when prompted.

For a quick local server from this folder:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000` in your browser.

