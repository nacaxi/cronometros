:root {
  --ink: #dce9f8;
  --ink-soft: rgba(220, 233, 248, 0.68);
  --glass: rgba(255, 255, 255, 0.06);
  --glass-strong: rgba(255, 255, 255, 0.12);
  --glass-border: rgba(255, 255, 255, 0.18);
  --cyan: #6fb8d9;
  --warn: #e8b4a2;
}

* { box-sizing: border-box; margin: 0; padding: 0; }

body {
  min-height: 100vh;
  color: var(--ink);
  font-family: "Space Grotesk", system-ui, sans-serif;
  background: linear-gradient(160deg, #040b1f 0%, #0a1a3f 55%, #0e2a5c 100%);
  background-attachment: fixed;
  display: flex;
  justify-content: center;
  padding: 32px 16px;
  position: relative;
  overflow-x: hidden;
}

/* Manchas de cor atrás do vidro, para o efeito aparecer */
body::before,
body::after {
  content: "";
  position: fixed;
  border-radius: 50%;
  filter: blur(70px);
  z-index: 0;
  animation: flutuar 18s ease-in-out infinite alternate;
}
body::before {
  width: 420px; height: 420px;
  top: -120px; left: -100px;
  background: #2f6fb5;
  opacity: 0.28;
}
body::after {
  width: 480px; height: 480px;
  bottom: -160px; right: -140px;
  background: #3f4aa0;
  opacity: 0.26;
  animation-delay: -9s;
}
@keyframes flutuar {
  from { transform: translate(0, 0) scale(1); }
  to   { transform: translate(60px, 40px) scale(1.15); }
}

main { width: 100%; max-width: 640px; position: relative; z-index: 1; }

h1 {
  font-family: "Unbounded", system-ui, sans-serif;
  font-weight: 600;
  font-size: 1.6rem;
  margin-bottom: 24px;
  text-shadow: none;
}

/* Base do vidro líquido */
.preset, .timer, .controls button {
  background: var(--glass);
  border: 1px solid var(--glass-border);
  backdrop-filter: blur(22px) saturate(180%);
  -webkit-backdrop-filter: blur(22px) saturate(180%);
  box-shadow:
    inset 0 1px 1px rgba(255, 255, 255, 0.22),
    inset 0 -8px 16px rgba(255, 255, 255, 0.03),
    0 10px 30px rgba(0, 5, 25, 0.45);
}

.presets {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  margin-bottom: 24px;
}

.preset {
  color: var(--ink);
  border-radius: 24px;
  padding: 18px 8px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-family: inherit;
  transition: transform 0.2s, background 0.2s;
}

.preset-name {
  font-family: "Unbounded", system-ui, sans-serif;
  font-weight: 600;
  font-size: 1.05rem;
}

.preset-info { font-size: 0.9rem; color: var(--ink-soft); }

.preset:hover { background: var(--glass-strong); transform: translateY(-2px); }
.preset.active {
  background: rgba(120, 175, 235, 0.2);
  border-color: rgba(150, 195, 240, 0.55);
  box-shadow:
    inset 0 1px 2px rgba(255, 255, 255, 0.3),
    0 0 18px rgba(80, 140, 210, 0.3),
    0 10px 30px rgba(0, 5, 25, 0.45);
}
.preset.active .preset-info { color: var(--ink); }

.timer {
  border-radius: 36px;
  padding: 36px 16px 32px;
  text-align: center;
  transition: box-shadow 0.3s;
}

.timer.finished {
  box-shadow:
    inset 0 1px 1px rgba(255, 255, 255, 0.22),
    0 0 28px rgba(80, 150, 220, 0.4),
    0 10px 30px rgba(0, 5, 25, 0.45);
}
.timer.warning .display { color: var(--warn); text-shadow: none; }

.round {
  font-family: "Unbounded", system-ui, sans-serif;
  font-weight: 400;
  font-size: 1rem;
  min-height: 1.6em;
  color: var(--ink-soft);
}

.display {
  font-family: "Space Grotesk", system-ui, sans-serif;
  font-weight: 700;
  font-size: clamp(4.5rem, 26vw, 8.5rem);
  line-height: 1.05;
  font-variant-numeric: tabular-nums;
  margin: 8px 0 16px;
  text-shadow: none;
}

.dots { display: flex; justify-content: center; gap: 10px; min-height: 16px; margin-bottom: 24px; }

.dot {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  border: 1.5px solid var(--glass-border);
  background: var(--glass);
}
.dot.current { background: var(--ink); border-color: var(--ink); }
.dot.done { background: var(--cyan); border-color: var(--cyan); box-shadow: none; }

.controls { display: flex; justify-content: center; gap: 12px; }

.controls button {
  font-family: "Unbounded", system-ui, sans-serif;
  font-weight: 500;
  font-size: 1rem;
  color: var(--ink);
  padding: 14px 30px;
  border-radius: 999px;
  cursor: pointer;
  transition: transform 0.15s, background 0.2s;
}
.controls button:hover:not(:disabled) { transform: translateY(-2px); background: var(--glass-strong); }
.controls button:active:not(:disabled) { transform: scale(0.97); }

.controls .main {
  background: rgba(90, 150, 220, 0.3);
  border-color: rgba(150, 195, 240, 0.5);
}
.controls .main:hover:not(:disabled) { background: rgba(90, 150, 220, 0.42); }
.controls button:disabled { opacity: 0.45; cursor: not-allowed; }

button:focus-visible { outline: 3px solid #fff; outline-offset: 3px; }

@media (max-width: 480px) {
  .presets { grid-template-columns: 1fr; }
  .preset { flex-direction: row; justify-content: space-between; align-items: center; padding: 16px 20px; }
}

@media (prefers-reduced-motion: reduce) {
  body::before, body::after { animation: none; }
}