/* ÁUDIO E AJUSTES: efeitos sonoros sintetizados na hora (Web Audio, sem arquivos nem músicas de terceiros),
   volume, mudo, música ambiente opcional, legendas dos sons e opções de acessibilidade (contraste, texto, animações). */
'use strict';

const Som = (() => {
  const CHAVE = 'scoobySqlConfig';
  let cfg = { volume: 70, mudo: false, musica: false, legendas: true, contraste: false, semAnim: false, texto: 100 };
  try { cfg = Object.assign(cfg, JSON.parse(localStorage.getItem(CHAVE)) || {}); } catch (e) {}
  let ac = null, mestre = null, drone = null, tLeg = null;
  const salvar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(cfg)); } catch (e) {} };

  function contexto() {      // só nasce depois de um gesto do jogador (exigência dos navegadores)
    if (!ac) {
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return null;
      ac = new A(); mestre = ac.createGain(); mestre.connect(ac.destination); mestre.gain.value = cfg.mudo ? 0 : cfg.volume / 100;
    }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  function nota(f, t, dur, tipo, vol) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = tipo; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(mestre); o.start(t); o.stop(t + dur + 0.05);
  }
  const EFEITOS = {   // leg: texto da legenda (vazio = sem legenda)
    clique: { leg: '', f: t => nota(520, t, 0.06, 'triangle', 0.12) },
    acerto: { leg: 'acorde alegre de sucesso', f: t => [523, 659, 784, 1047].forEach((q, i) => nota(q, t + i * 0.09, 0.35, 'triangle', 0.2)) },
    nivel: { leg: 'fanfarra de nível concluído', f: t => [392, 523, 659, 784, 1047].forEach((q, i) => nota(q, t + i * 0.11, 0.45, 'triangle', 0.22)) },
    erro: { leg: 'tom grave de erro', f: t => { nota(180, t, 0.25, 'sawtooth', 0.14); nota(140, t + 0.14, 0.3, 'sawtooth', 0.14); } },
    incompleto: { leg: 'tom curto de tentativa', f: t => nota(330, t, 0.2, 'triangle', 0.14) },
    bloqueio: { leg: 'alerta de comando bloqueado', f: t => { nota(300, t, 0.12, 'square', 0.1); nota(300, t + 0.18, 0.12, 'square', 0.1); } },
    cena: { leg: 'sussurro de suspense', f: t => { nota(196, t, 0.7, 'sine', 0.1); nota(207, t, 0.7, 'sine', 0.1); } },
    revelacao: { leg: 'trovão e acorde de revelação', f: t => { nota(65, t, 0.8, 'sawtooth', 0.18); [392, 494, 587].forEach(q => nota(q, t + 0.3, 0.9, 'triangle', 0.16)); } }
  };
  function legendar(texto) {
    const el = document.querySelector('#legenda'); clearTimeout(tLeg);
    if (!cfg.legendas || !texto) { el.hidden = true; return; }
    el.textContent = '♪ ' + texto; el.hidden = false;
    tLeg = setTimeout(() => { el.hidden = true; }, 2400);
  }
  function tocar(nome) {
    const e = EFEITOS[nome]; if (!e) return;
    legendar(e.leg);                                   // as legendas aparecem mesmo com o som mudo
    if (cfg.mudo || cfg.volume === 0) return;
    const a = contexto(); if (a) e.f(a.currentTime);
  }
  function musica() {     // fundo ambiente discreto: três tons graves com variação lenta
    const quer = cfg.musica && !cfg.mudo && cfg.volume > 0;
    if (quer && !drone) {
      const a = contexto(); if (!a) return;
      const g = a.createGain(); g.gain.value = 0.1; g.connect(mestre);
      const os = [55, 82.41, 110.3].map((f, i) => { const o = a.createOscillator(); o.type = i === 2 ? 'triangle' : 'sine'; o.frequency.value = f; o.connect(g); o.start(); return o; });
      const lfo = a.createOscillator(), lg = a.createGain(); lfo.frequency.value = 0.12; lg.gain.value = 0.05; lfo.connect(lg); lg.connect(g.gain); lfo.start();
      drone = os.concat(lfo); legendar('música ambiente de suspense suave');
    } else if (!quer && drone) { drone.forEach(o => { try { o.stop(); } catch (e) {} }); drone = null; }
  }
  function aplicar() {
    const b = document.body, r = document.documentElement;
    if (b) { b.classList.toggle('alto-contraste', cfg.contraste); b.classList.toggle('sem-anim', cfg.semAnim); }
    if (r) r.style.fontSize = cfg.texto + '%';
    if (mestre) mestre.gain.value = cfg.mudo ? 0 : cfg.volume / 100;
    musica();
  }
  function definir(chave, valor) { cfg[chave] = valor; salvar(); aplicar(); }
  const semMovimento = () => !!(cfg.semAnim || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches));
  return { tocar, definir, aplicar, legendar, semMovimento, cfg: () => Object.assign({}, cfg) };
})();
