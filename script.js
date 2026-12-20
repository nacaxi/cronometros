// Formatos: duração (em segundos) de cada tempo
const PRESETS = [
  { nome: "5 tempos", tempos: [60, 60, 60, 60, 60] },
  { nome: "1 tempo", tempos: [90] },
  { nome: "2 tempos", tempos: [60, 120] },
];

const presetBtns = document.querySelectorAll(".preset");
const timerEl = document.getElementById("timer");
const roundEl = document.getElementById("round");
const displayEl = document.getElementById("display");
const dotsEl = document.getElementById("dots");
const startBtn = document.getElementById("start");
const resetBtn = document.getElementById("reset");

let preset = null;
let idx = 0;          // tempo atual
let restante = 0;     // segundos restantes (quando pausado)
let fimEm = 0;        // timestamp de término do tempo atual
let rodando = false;
let terminou = false;
let intervalo = null;
let audioCtx = null;

/* ---------- Sons (Web Audio, sem arquivos) ---------- */

function getAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === "suspended") audioCtx.resume();
  return audioCtx;
}

function nota(freq, inicio, dur, volume = 0.25) {
  const ctx = getAudio();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.value = freq;
  const t = ctx.currentTime + inicio;
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(volume, t + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

// Sonzinho ao fim de cada tempo
function somFimDoTempo() {
  nota(880, 0, 0.35);
  nota(660, 0.25, 0.5);
}

// Musiquinha ao fim de tudo
function somFinal() {
  [523, 659, 784, 1047].forEach((f, i) => nota(f, i * 0.18, 0.4));
  nota(1047, 0.8, 0.9);
}

// Bip curtinho nos 3 últimos segundos
function bipContagem() {
  nota(1000, 0, 0.12, 0.15);
}

/* ---------- Lógica ---------- */

function formatar(seg) {
  const s = Math.max(0, Math.ceil(seg));
  const m = String(Math.floor(s / 60)).padStart(2, "0");
  const r = String(s % 60).padStart(2, "0");
  return `${m}:${r}`;
}

function desenharPontos() {
  dotsEl.innerHTML = "";
  if (!preset || preset.tempos.length < 2) return;
  preset.tempos.forEach((_, i) => {
    const d = document.createElement("span");
    d.className = "dot";
    if (i < idx || terminou) d.classList.add("done");
    else if (i === idx) d.classList.add("current");
    dotsEl.appendChild(d);
  });
}

function desenhar() {
  displayEl.textContent = formatar(restante);
  if (terminou) {
    roundEl.textContent = "Acabou!";
  } else if (preset.tempos.length === 1) {
    roundEl.textContent = "1 tempo";
  } else {
    roundEl.textContent = `Tempo ${idx + 1} de ${preset.tempos.length}`;
  }
  timerEl.classList.toggle("finished", terminou);
  timerEl.classList.toggle("warning", rodando && restante <= 3 && restante > 0);
  desenharPontos();
}

let ultimoBip = null;

function tick() {
  restante = (fimEm - Date.now()) / 1000;

  const inteiro = Math.ceil(restante);
  if (inteiro <= 3 && inteiro >= 1 && inteiro !== ultimoBip) {
    ultimoBip = inteiro;
    bipContagem();
  }

  if (restante <= 0) {
    if (idx < preset.tempos.length - 1) {
      somFimDoTempo();
      idx++;
      restante = preset.tempos[idx];
      fimEm = Date.now() + restante * 1000;
      ultimoBip = null;
    } else {
      somFinal();
      parar();
      terminou = true;
      restante = 0;
      startBtn.textContent = "Iniciar";
      startBtn.disabled = true;
    }
  }
  desenhar();
}

function parar() {
  rodando = false;
  clearInterval(intervalo);
  intervalo = null;
}

function escolher(i) {
  parar();
  preset = PRESETS[i];
  idx = 0;
  terminou = false;
  restante = preset.tempos[0];
  ultimoBip = null;
  presetBtns.forEach((b, j) => b.classList.toggle("active", j === i));
  startBtn.disabled = false;
  resetBtn.disabled = false;
  startBtn.textContent = "Iniciar";
  desenhar();
}

function alternar() {
  if (!preset || terminou) return;
  getAudio(); // libera o áudio após o clique
  if (rodando) {
    parar();
    startBtn.textContent = "Continuar";
  } else {
    rodando = true;
    fimEm = Date.now() + restante * 1000;
    intervalo = setInterval(tick, 200);
    startBtn.textContent = "Pausar";
  }
  desenhar();
}

presetBtns.forEach((b, i) => b.addEventListener("click", () => escolher(i)));
startBtn.addEventListener("click", alternar);
resetBtn.addEventListener("click", () => {
  if (preset) escolher(PRESETS.indexOf(preset));
});

/* ---------- Instalar como app ---------- */

const installBtn = document.getElementById("install");
const iosHint = document.getElementById("ios-hint");
let pedidoInstalar = null;

const jaInstalado =
  window.matchMedia("(display-mode: standalone)").matches || navigator.standalone;

// Android / Chrome / Edge: o navegador avisa que dá para instalar
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  pedidoInstalar = e;
  if (!jaInstalado) installBtn.hidden = false;
});

installBtn.addEventListener("click", async () => {
  if (!pedidoInstalar) return;
  pedidoInstalar.prompt();
  await pedidoInstalar.userChoice;
  pedidoInstalar = null;
  installBtn.hidden = true;
});

window.addEventListener("appinstalled", () => { installBtn.hidden = true; });

// iPhone / iPad: o Safari não tem botão automático, então mostramos a dica
if (/iphone|ipad|ipod/i.test(navigator.userAgent) && !jaInstalado) {
  iosHint.hidden = false;
}

// Service worker (só funciona em https ou localhost)
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
