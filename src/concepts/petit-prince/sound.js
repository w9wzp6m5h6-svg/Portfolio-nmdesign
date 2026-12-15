/**
 * PETIT PRINCE® — son de la boutique, entièrement synthétisé (WebAudio, aucun fichier).
 *
 * Coupé par défaut. Il ne démarre que sur un geste du visiteur (bouton « Son ») : les navigateurs
 * refusent la lecture automatique, et c'est aussi une question de respect. Le choix est mémorisé ;
 * au retour, le son reprend au premier clic ou à la première touche, jamais avant.
 *
 * Sons : bourdonnement des tubes, pompe hydraulique, impact de la presse, détente du vérin,
 * rideau métallique, disjoncteurs de la boutique, ambiance (drone grave), cliquetis du convoyeur,
 * survol, ouverture de fiche, ajout au panier.
 */
const KEY = 'petit-prince:sound';

export function createSound() {
  let ctx = null, master = null, bus = null, ambience = null;
  let enabled = false;
  const subs = new Set();
  let wanted = false;
  try { wanted = localStorage.getItem(KEY) === 'on'; } catch { /* stockage refusé */ }

  const notify = () => subs.forEach((fn) => fn(enabled));

  function init() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 4;
    master.connect(comp).connect(ctx.destination);
    bus = ctx.createGain();
    bus.gain.value = 0.9;
    bus.connect(master);
    return true;
  }

  /* ---- briques ---- */
  let noiseBuf = null;
  const noise = () => {
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    s.loop = true;
    return s;
  };
  const env = (g, t, a, peak, d, end = 0.0001) => {
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(end, t + a + d);
  };
  const filt = (type, f, q = 0.7) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  const gain = (v = 0) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const osc = (type, f) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; return o; };
  const stopAt = (nodes, t) => nodes.forEach((n) => { try { n.stop(t); } catch { /* déjà arrêté */ } });

  /* ---- sons ponctuels ---- */
  const SFX = {
    // ballast de tube fluorescent : claquement + bourdonnement à 100 Hz
    flicker(t) {
      for (const dt of [0, 0.07, 0.23, 0.29, 0.47, 0.75]) {
        const n = noise(), f = filt('bandpass', 2400, 1.2), g = gain();
        n.connect(f).connect(g).connect(bus);
        env(g, t + dt, 0.002, 0.25, 0.05);
        n.start(t + dt); stopAt([n], t + dt + 0.08);
      }
      const o = osc('sawtooth', 100), f = filt('lowpass', 900), g = gain();
      o.connect(f).connect(g).connect(bus);
      env(g, t + 0.75, 0.05, 0.05, 1.6);
      o.start(t + 0.75); stopAt([o], t + 2.5);
    },
    // pompe hydraulique : moteur qui monte en charge, sifflement d'huile
    hydraulic(t) {
      const o = osc('sawtooth', 62), o2 = osc('square', 124.5), f = filt('lowpass', 420, 2), g = gain();
      o.frequency.linearRampToValueAtTime(96, t + 2.2);
      o2.frequency.linearRampToValueAtTime(193, t + 2.2);
      const g2 = gain(0.25);
      o.connect(f); o2.connect(g2).connect(f);
      f.connect(g).connect(bus);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.16, t + 0.4);
      g.gain.setValueAtTime(0.16, t + 2.1);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 2.5);
      const n = noise(), nf = filt('bandpass', 3200, 3), ng = gain();
      n.connect(nf).connect(ng).connect(bus);
      ng.gain.setValueAtTime(0.0001, t);
      ng.gain.exponentialRampToValueAtTime(0.035, t + 1.2);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
      [o, o2, n].forEach((s) => s.start(t));
      stopAt([o, o2, n], t + 2.6);
    },
    // impact : coup sourd (chute de hauteur), souffle et résonance métallique inharmonique
    impact(t) {
      const o = osc('sine', 120), g = gain();
      o.frequency.setValueAtTime(120, t);
      o.frequency.exponentialRampToValueAtTime(34, t + 0.35);
      o.connect(g).connect(bus);
      env(g, t, 0.004, 1.0, 0.9);
      const n = noise(), f = filt('lowpass', 1800), ng = gain();
      f.frequency.setValueAtTime(5000, t);
      f.frequency.exponentialRampToValueAtTime(200, t + 0.5);
      n.connect(f).connect(ng).connect(bus);
      env(ng, t, 0.002, 0.7, 0.45);
      const parts = [[312, 0.12, 1.8], [547, 0.08, 1.4], [911, 0.05, 1.1], [1503, 0.03, 0.7]];
      const ring = parts.map(([fr, a, d]) => {
        const r = osc('sine', fr), rg = gain();
        r.connect(rg).connect(bus);
        env(rg, t + 0.005, 0.003, a, d);
        return r;
      });
      [o, n, ...ring].forEach((s) => s.start(t));
      stopAt([o, n, ...ring], t + 2);
    },
    // détente : la pression retombe (souffle), le vérin remonte
    lift(t) {
      const n = noise(), f = filt('highpass', 1800), g = gain();
      n.connect(f).connect(g).connect(bus);
      env(g, t, 0.01, 0.12, 0.9);
      const o = osc('sawtooth', 90), of = filt('lowpass', 300, 1.5), og = gain();
      o.frequency.linearRampToValueAtTime(70, t + 1.4);
      o.connect(of).connect(og).connect(bus);
      og.gain.setValueAtTime(0.0001, t);
      og.gain.exponentialRampToValueAtTime(0.09, t + 0.2);
      og.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
      [n, o].forEach((s) => s.start(t));
      stopAt([n, o], t + 1.6);
    },
    // rideau métallique : lames qui cliquettent en s'enroulant
    shutter(t) {
      const n = noise(), f = filt('bandpass', 1100, 1.4), g = gain(), am = osc('square', 17), amg = gain(0.5);
      am.connect(amg).connect(g.gain);
      n.connect(f).connect(g).connect(bus);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.09, t + 0.15);
      g.gain.setValueAtTime(0.09, t + 1.3);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
      const m = osc('sawtooth', 48), mf = filt('lowpass', 200), mg = gain();
      m.connect(mf).connect(mg).connect(bus);
      env(mg, t, 0.1, 0.06, 1.5);
      [n, am, m].forEach((s) => s.start(t));
      stopAt([n, am, m], t + 1.7);
    },
    // disjoncteurs : trois claquements, la boutique s'allume
    lights(t) {
      [0, 0.32, 0.6].forEach((dt, i) => {
        const n = noise(), f = filt('bandpass', 1400 - i * 250, 2), g = gain();
        n.connect(f).connect(g).connect(bus);
        env(g, t + dt, 0.001, 0.35, 0.07);
        const o = osc('sine', 80 - i * 6), og = gain();
        o.connect(og).connect(bus);
        env(og, t + dt, 0.002, 0.18, 0.18);
        n.start(t + dt); o.start(t + dt);
        stopAt([n, o], t + dt + 0.3);
      });
    },
    tick(t) {
      const n = noise(), f = filt('bandpass', 4200, 6), g = gain();
      n.connect(f).connect(g).connect(bus);
      env(g, t, 0.001, 0.12, 0.03);
      n.start(t); stopAt([n], t + 0.05);
    },
    hover(t) {
      const o = osc('sine', 1320), g = gain();
      o.connect(g).connect(bus);
      env(g, t, 0.004, 0.025, 0.12);
      o.start(t); stopAt([o], t + 0.15);
    },
    open(t) {
      const n = noise(), f = filt('bandpass', 400, 1.2), g = gain();
      f.frequency.setValueAtTime(300, t);
      f.frequency.exponentialRampToValueAtTime(2600, t + 0.5);
      n.connect(f).connect(g).connect(bus);
      env(g, t, 0.08, 0.08, 0.5);
      n.start(t); stopAt([n], t + 0.7);
    },
    add(t) {
      [[660, 0], [990, 0.09]].forEach(([fr, dt]) => {
        const o = osc('triangle', fr), g = gain();
        o.connect(g).connect(bus);
        env(g, t + dt, 0.004, 0.09, 0.25);
        o.start(t + dt); stopAt([o], t + dt + 0.3);
      });
    },
  };

  /* ---- ambiance continue ---- */
  function startAmbience() {
    if (ambience || !ctx) return;
    const out = gain(0);
    const lp = filt('lowpass', 260, 0.5);
    out.connect(lp).connect(bus);
    const nodes = [];
    // drone grave chaud (deux scies désaccordées, filtrées)
    for (const f of [55, 55.4, 82.6]) {
      const o = osc('sawtooth', f), g = gain(f > 80 ? 0.25 : 0.5);
      o.connect(g).connect(out); nodes.push(o);
    }
    // ronflement secteur et souffle de salle
    const hum = osc('sine', 100), hg = gain(0.12);
    hum.connect(hg).connect(out); nodes.push(hum);
    const n = noise(), nf = filt('lowpass', 500), ng = gain(0.3);
    n.connect(nf).connect(ng).connect(out); nodes.push(n);
    nodes.forEach((s) => s.start());
    out.gain.setTargetAtTime(0.05, ctx.currentTime, 1.2);
    ambience = { out, nodes };
  }

  function play(name, delay = 0) {
    if (!enabled || !ctx || !SFX[name]) return;
    try { SFX[name](ctx.currentTime + 0.01 + delay); } catch { /* nœud refusé : on ignore */ }
  }

  async function enable() {
    if (!init()) return false;
    try { await ctx.resume(); } catch { return false; }
    enabled = true;
    master.gain.setTargetAtTime(0.8, ctx.currentTime, 0.15);
    startAmbience();
    try { localStorage.setItem(KEY, 'on'); } catch { /* stockage refusé */ }
    notify();
    return true;
  }
  function disable() {
    enabled = false;
    if (ctx) master.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
    try { localStorage.setItem(KEY, 'off'); } catch { /* stockage refusé */ }
    notify();
  }

  // préférence mémorisée : reprise au premier geste, jamais en lecture automatique
  if (wanted) {
    const arm = () => { window.removeEventListener('pointerdown', arm, true); window.removeEventListener('keydown', arm, true); if (!enabled) enable(); };
    window.addEventListener('pointerdown', arm, true);
    window.addEventListener('keydown', arm, true);
  }
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend?.(); else if (enabled) ctx.resume?.();
  });

  return {
    get enabled() { return enabled; },
    get wanted() { return wanted; },
    enable, disable,
    toggle() { return enabled ? (disable(), false) : enable(); },
    play,
    /** Ambiance : 0 (atelier) → 1 (boutique). */
    setAmbience(k) {
      if (!ambience || !ctx) return;
      ambience.out.gain.setTargetAtTime(0.03 + 0.04 * k, ctx.currentTime, 0.8);
    },
    subscribe(fn) { subs.add(fn); fn(enabled); return () => subs.delete(fn); },
  };
}
