# Stepcraft

Zero-instrumentation C++ DSA execution and state visualizer tailored for competitive programming and LeetCode-style problem solving.

## Features

- **Zero-Instrumentation C++20 Execution:** Paste standard `class Solution { ... };` methods or standalone `int main()` programs directly—no custom logging macros or print boilerplate required.
- **Real `g++` Compilation & Step Tracing:** Executes real C++ via `g++` with a 300-step safety cap and 3s execution timeout to guard against infinite loops.
- **Smart Heuristic Visualization Stage:**
  - **1D Arrays + Auto-Bound Pointers:** Renders `vector<int>` as indexed cells with smoothly animated pointer badges (`i`, `j`, `left`, `right`, `low`, `high`, `mid`, `start`, `end`, and in-bounds integer variables) plus active window highlighting.
  - **2D Grids:** Renders `vector<vector<int>>` matrices with row/column indices, crosshair tracking, and read/write cell highlights.
  - **State Inspector & Manual Override:** Displays scalar variables, `prev → cur` value diffs, return values, stdout, and one-click pin/unpin controls to attach or detach any integer variable as an array pointer.
- **Precision Daylight UI:** Single-viewport `100vh` split layout with CodeMirror 6 active-line highlighting, preset switcher (`Two Sum`, `Binary Search`, `Longest Turbulent Subarray`, `2D Grid DP`), editable test inputs, and a floating playback scrubber dock (`ArrowLeft`, `ArrowRight`, `Space`, `Ctrl+Enter`).

## Prerequisites

- **Node.js** 20+
- **`g++`** with C++20 support (e.g., MSYS2 UCRT64 `g++` on Windows, GCC/Clang on Linux/macOS) available in `PATH`

## Getting Started

```bash
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

## Scripts

- `npm run dev` — Start the Express tracing API (`:3001`) and Vite dev server (`:5173`)
- `npm run test:tracer` — Run automated C++ tracer tests across all presets and edge cases
- `npm run typecheck` — Typecheck both client and server TypeScript
- `npm run build` — Build client (`dist/`) and server (`dist-server/`)
- `npm start` — Run production server serving `dist/`
