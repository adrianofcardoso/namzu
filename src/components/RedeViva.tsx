"use client";
import { useEffect, useRef } from "react";

type No = { ax: number; ay: number; amp: number; vel: number; fase: number; x: number; y: number; r: number; luz: number; rotulo?: string; estrela?: boolean };
type Pulso = { de: number; para: number; ini: number; dur: number; resto: number };

// Assuntos reais do namzu, ligados como no grafo do app. Posições em fração da zona: alta (desktop, ao lado do texto) ou baixa (celular).
const TOPICOS = [
  { rotulo: "Vetores", alto: [0.78, 0.12], baixo: [0.16, 0.3] },
  { rotulo: "Percorrer", alto: [0.92, 0.2], baixo: [0.46, 0.14] },
  { rotulo: "Maior e menor", alto: [0.62, 0.56], baixo: [0.82, 0.3] },
  { rotulo: "Matrizes", alto: [0.22, 0.44], baixo: [0.3, 0.66] },
  { rotulo: "Somas", alto: [0.8, 0.7], baixo: [0.64, 0.76] },
  { rotulo: "Transposta", alto: [0.58, 0.84], baixo: [0.88, 0.62] },
] as const;
const ELOS: [number, number][] = [[0, 1], [1, 2], [0, 3], [3, 4], [3, 5]];
const VIZINHOS = TOPICOS.map((_, i) => ELOS.flatMap(([a, b]) => (a === i ? [b] : b === i ? [a] : [])));

// Gerador pseudoaleatório com semente: o desenho é o mesmo a cada visita, só o pulso varia.
const semente = (a: number) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

function construir(w: number, h: number): No[] {
  const alto = h >= w * 0.9, rnd = semente(7);
  const nos: No[] = TOPICOS.map((t) => {
    const [fx, fy] = alto ? t.alto : t.baixo;
    return { ax: fx * w, ay: fy * h, amp: 5, vel: 0.22 + rnd() * 0.1, fase: rnd() * 6.28, x: fx * w, y: fy * h, r: 4.5, luz: 0, rotulo: t.rotulo };
  });
  const livres = Math.max(18, Math.min(52, Math.round((w * h) / 9000)));
  for (let i = 0; i < livres; i++) {
    const ax = w * rnd(), ay = h * rnd(), estrela = i % 7 === 3; // uma em cada sete é a estrelinha da logo
    nos.push({ ax, ay, amp: 8 + rnd() * 14, vel: 0.12 + rnd() * 0.2, fase: rnd() * 6.28, x: ax, y: ay, r: estrela ? 3 + rnd() * 2 : 1.6 + rnd() * 1.4, luz: 0, estrela });
  }
  return nos;
}

/**
 * O grafo do namzu, vivo: pontos à deriva, ligados quando ficam perto, e de tempos em tempos um pulso passa de um ponto
 * ao vizinho e acende o ponto onde chega, às vezes seguindo adiante. É a ideia da plataforma: o conhecimento indo de um
 * estudante para outro. Decorativo (aria-hidden). Com "reduzir movimento", desenha um quadro parado.
 */
export function RedeViva() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current, ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const parado = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const estrela = new Path2D("M0 -1Q.1 -.1 1 0Q.1 .1 0 1Q-.1 .1 -1 0Q-.1 -.1 0 -1Z"); // a estrela de quatro pontas da logo
    let w = 0, h = 0, nos: No[] = [], L = 150, raf = 0, inicio = performance.now(), ultimo = inicio, proximo = inicio + 900;
    let pulsos: Pulso[] = [], ponteiro: { x: number; y: number } | null = null;
    let cores = { tinta: "#000", acento: "#b0502a", mudo: "#666" }, fonte = "sans-serif";

    const lerCores = () => {
      const cs = getComputedStyle(document.documentElement), v = (n: string, o: string) => cs.getPropertyValue(n).trim() || o;
      cores = { tinta: v("--ink", "#000"), acento: v("--acc", "#b0502a"), mudo: v("--mute", "#666") };
      fonte = getComputedStyle(document.body).fontFamily;
    };

    const vizinho = (de: number, evitar?: number): number | null => {
      const lista = de < TOPICOS.length ? VIZINHOS[de].filter((x) => x !== evitar) : [];
      if (lista.length && Math.random() < 0.8) return lista[Math.floor(Math.random() * lista.length)];
      const perto = nos.flatMap((n, i) => (i !== de && i !== evitar && Math.hypot(n.x - nos[de].x, n.y - nos[de].y) < L ? [i] : []));
      return perto.length ? perto[Math.floor(Math.random() * perto.length)] : null;
    };
    const pulsar = (de: number, resto: number, agora: number, evitar?: number) => {
      const para = vizinho(de, evitar);
      if (para !== null) pulsos.push({ de, para, ini: agora, dur: 900, resto });
    };

    const desenhar = (agora: number, dt: number) => {
      const t = parado ? 2.5 : (agora - inicio) / 1000;
      ctx.clearRect(0, 0, w, h);
      for (const n of nos) { n.x = n.ax + Math.sin(t * n.vel + n.fase) * n.amp; n.y = n.ay + Math.cos(t * n.vel * 0.8 + n.fase * 1.3) * n.amp; n.luz = Math.max(0, n.luz - dt * 1.4); }
      ctx.lineWidth = 1; ctx.strokeStyle = cores.tinta;
      for (let i = 0; i < nos.length; i++) for (let j = i + 1; j < nos.length; j++) {
        const d = Math.hypot(nos[i].x - nos[j].x, nos[i].y - nos[j].y);
        if (d < L) { ctx.globalAlpha = (1 - d / L) * 0.28; ctx.beginPath(); ctx.moveTo(nos[i].x, nos[i].y); ctx.lineTo(nos[j].x, nos[j].y); ctx.stroke(); }
      }
      ctx.globalAlpha = 0.5;
      for (const [a, b] of ELOS) { ctx.beginPath(); ctx.moveTo(nos[a].x, nos[a].y); ctx.lineTo(nos[b].x, nos[b].y); ctx.stroke(); }
      if (ponteiro) {
        ctx.strokeStyle = cores.acento;
        for (const n of nos) { const d = Math.hypot(n.x - ponteiro.x, n.y - ponteiro.y); if (d < 170) { ctx.globalAlpha = (1 - d / 170) * 0.55; ctx.beginPath(); ctx.moveTo(n.x, n.y); ctx.lineTo(ponteiro.x, ponteiro.y); ctx.stroke(); n.luz = Math.max(n.luz, (1 - d / 170) * 0.7); } }
        ctx.strokeStyle = cores.tinta;
      }
      // pulsos: um ponto com rastro que viaja pelo elo e acende o destino
      pulsos = pulsos.filter((p) => {
        const k = Math.min(1, (agora - p.ini) / p.dur), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        const a = nos[p.de], b = nos[p.para], x = a.x + (b.x - a.x) * e, y = a.y + (b.y - a.y) * e, ke = Math.max(0, e - 0.12);
        ctx.strokeStyle = cores.acento; ctx.globalAlpha = 0.9; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(a.x + (b.x - a.x) * ke, a.y + (b.y - a.y) * ke); ctx.lineTo(x, y); ctx.stroke(); ctx.lineWidth = 1;
        if (k < 1) return true;
        b.luz = 1;
        if (p.resto > 0 && Math.random() < 0.6) pulsar(p.para, p.resto - 1, agora, p.de);
        return false;
      });
      ctx.font = `500 12px ${fonte}`; ctx.textBaseline = "middle";
      for (const n of nos) {
        if (n.estrela) {
          ctx.globalAlpha = 0.3 + 0.4 * (0.5 + 0.5 * Math.sin(t * 1.1 + n.fase)); ctx.fillStyle = n.fase > 3.4 ? cores.acento : cores.tinta;
          ctx.save(); ctx.translate(n.x, n.y); ctx.scale(n.r * 1.7, n.r * 1.7); ctx.fill(estrela); ctx.restore();
          continue;
        }
        ctx.globalAlpha = 0.55 + n.luz * 0.4; ctx.fillStyle = n.luz > 0.05 ? cores.acento : cores.tinta;
        ctx.beginPath(); ctx.arc(n.x, n.y, n.r + n.luz * 2, 0, 6.2832); ctx.fill();
        if (n.luz > 0.02) { ctx.strokeStyle = cores.acento; ctx.globalAlpha = n.luz * 0.5; ctx.beginPath(); ctx.arc(n.x, n.y, n.r + 3 + (1 - n.luz) * 12, 0, 6.2832); ctx.stroke(); }
        if (n.rotulo) {
          ctx.globalAlpha = 0.6 + n.luz * 0.4; ctx.fillStyle = n.luz > 0.05 ? cores.acento : cores.mudo;
          const direita = n.x < w * 0.6; ctx.textAlign = direita ? "left" : "right";
          ctx.fillText(n.rotulo, n.x + (direita ? 11 : -11), n.y + 0.5);
        }
      }
      ctx.globalAlpha = 1;
    };

    const quadro = (agora: number) => {
      const dt = Math.min(0.05, (agora - ultimo) / 1000); ultimo = agora;
      if (agora >= proximo) { pulsar(Math.floor(Math.random() * TOPICOS.length), 2, agora); proximo = agora + 1400 + Math.random() * 1400; }
      desenhar(agora, dt);
      raf = requestAnimationFrame(quadro);
    };

    const ajustar = () => {
      const r = canvas.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
      w = r.width; h = r.height; L = h >= w * 0.9 ? 130 : 100;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      nos = construir(w, h); pulsos = [];
      if (parado) desenhar(performance.now(), 0);
    };
    const mover = (e: PointerEvent) => { if (e.pointerType === "touch") return; const r = canvas.getBoundingClientRect(); ponteiro = { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const sair = () => { ponteiro = null; };
    const visibilidade = () => { cancelAnimationFrame(raf); if (!document.hidden && !parado) { ultimo = performance.now(); raf = requestAnimationFrame(quadro); } };
    const tema = () => { lerCores(); if (parado) desenhar(performance.now(), 0); };

    lerCores(); ajustar();
    const ro = new ResizeObserver(ajustar); ro.observe(canvas);
    const mo = new MutationObserver(tema); mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-tema"] });
    const mq = matchMedia("(prefers-color-scheme: dark)"); mq.addEventListener("change", tema);
    if (!parado) {
      window.addEventListener("pointermove", mover); document.documentElement.addEventListener("mouseleave", sair);
      document.addEventListener("visibilitychange", visibilidade); raf = requestAnimationFrame(quadro);
    }
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); mo.disconnect(); mq.removeEventListener("change", tema);
      window.removeEventListener("pointermove", mover); document.documentElement.removeEventListener("mouseleave", sair); document.removeEventListener("visibilitychange", visibilidade);
    };
  }, []);
  return <canvas ref={ref} aria-hidden="true" />;
}
