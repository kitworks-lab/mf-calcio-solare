// Calcio Solare — Main Entry Point, Fixed-Timestep Loop & Broadcast HUD Sync

import { PHYSICS, FORMATIONS } from './config.js';
import { MatchEngine } from './match.js';
import { MatchRenderer } from './renderer.js';
import { InputController } from './input.js';
import { SoundEngine } from './audio.js';
import { applyShotPreset, createDebugBridge } from './shots.js';

function boot() {
  const canvas = document.getElementById('pitch-canvas');
  if (!canvas) return;

  const sound = new SoundEngine();
  const engine = new MatchEngine({ sound });
  const renderer = new MatchRenderer(canvas);
  const input = new InputController(canvas, engine.camera);
  input.attach();

  const $ = (id) => document.getElementById(id);
  const dom = {
    scoreHome: $('hud-score-home'), scoreAway: $('hud-score-away'),
    clock: $('hud-clock'), half: $('hud-half'), tactic: $('hud-tactic'),
    muteBtn: $('hud-mute-btn'), pressBadge: $('hud-press-badge'), halftimePill: $('hud-halftime-pill'),
    goalBanner: $('goal-banner'), goalClub: $('goal-banner-club'),
    goalScorer: $('goal-banner-scorer'), goalMinute: $('goal-banner-minute'),
    titleOverlay: $('title-overlay'), pauseOverlay: $('pause-overlay'), fulltimeOverlay: $('fulltime-overlay'),
    ftScoreHome: $('ft-score-home'), ftScoreAway: $('ft-score-away'),
    ftOutcome: $('ft-outcome'), ftScorers: $('ft-scorers'),
    ftPossHome: $('ft-poss-home'), ftPossAway: $('ft-poss-away'),
    ftShotsHome: $('ft-shots-home'), ftShotsAway: $('ft-shots-away'),
    ftPassHome: $('ft-pass-home'), ftPassAway: $('ft-pass-away'),
    ftStamHome: $('ft-stam-home'), ftStamAway: $('ft-stam-away'),
    barPoss: $('ft-bar-poss'), barShots: $('ft-bar-shots'),
    barPass: $('ft-bar-pass'), barStam: $('ft-bar-stam'),
    btnKickoff: $('btn-kickoff'), btnResume: $('btn-resume'),
    btnRestartPause: $('btn-restart-pause'), btnPlayAgain: $('btn-play-again'), btnGoldenGoal: $('btn-golden-goal'),
    lengthButtons: Array.from(document.querySelectorAll('[data-match-length]')),
    diffButtons: Array.from(document.querySelectorAll('[data-difficulty]')),
  };

  let lastFulltimeKey = '';

  function syncHud() {
    const snap = engine.getSnapshot();
    dom.scoreHome.textContent = String(snap.score.home);
    dom.scoreAway.textContent = String(snap.score.away);
    dom.clock.textContent = snap.clock;
    dom.half.textContent = snap.halfLabel;
    dom.tactic.textContent = FORMATIONS[snap.formationId]?.label || '1-2-1 BALANCED';

    if (dom.muteBtn) {
      dom.muteBtn.textContent = sound.muted ? 'SOUND OFF' : 'SOUND ON';
      dom.muteBtn.classList.toggle('is-muted', sound.muted);
    }
    if (dom.pressBadge) dom.pressBadge.classList.toggle('is-visible', engine.teamPressActive && snap.state === 'playing');
    if (dom.halftimePill) dom.halftimePill.classList.toggle('is-visible', snap.state === 'halftime');

    const showGoal = snap.state === 'goal' && snap.lastGoal;
    dom.goalBanner.classList.toggle('is-visible', Boolean(showGoal));
    if (showGoal) {
      dom.goalBanner.dataset.team = snap.lastGoal.team;
      dom.goalClub.textContent = snap.lastGoal.clubName;
      dom.goalScorer.textContent = `#${snap.lastGoal.number} ${snap.lastGoal.scorerName.toUpperCase()}`;
      dom.goalMinute.textContent = `${snap.lastGoal.minute}'`;
    }

    dom.titleOverlay.classList.toggle('is-hidden', snap.state !== 'title');
    dom.pauseOverlay.classList.toggle('is-hidden', !snap.paused);
    dom.fulltimeOverlay.classList.toggle('is-hidden', snap.state !== 'fulltime');

    if (snap.state === 'fulltime') {
      const key = `${snap.score.home}-${snap.score.away}-${snap.goals.length}`;
      if (key !== lastFulltimeKey) {
        lastFulltimeKey = key;
        renderFulltimeCard(snap);
      }
    } else {
      lastFulltimeKey = '';
    }
  }

  function setBar(el, homeVal, awayVal) {
    if (!el) return;
    const tot = homeVal + awayVal;
    const pct = tot > 0 ? Math.max(12, Math.min(88, Math.round((homeVal / tot) * 100))) : 50;
    el.style.width = `${pct}%`;
  }

  function renderFulltimeCard(snap) {
    dom.ftScoreHome.textContent = String(snap.score.home);
    dom.ftScoreAway.textContent = String(snap.score.away);
    if (snap.score.home > snap.score.away) {
      dom.ftOutcome.textContent = 'SOLARE SC VICTORY'; dom.ftOutcome.dataset.result = 'win';
    } else if (snap.score.home < snap.score.away) {
      dom.ftOutcome.textContent = 'MISTRAL FC VICTORY'; dom.ftOutcome.dataset.result = 'loss';
    } else {
      dom.ftOutcome.textContent = 'LEVEL AT FULL TIME'; dom.ftOutcome.dataset.result = 'draw';
    }
    dom.btnGoldenGoal.classList.toggle('is-hidden', snap.score.home !== snap.score.away);

    dom.ftScorers.innerHTML = '';
    if (snap.goals.length === 0) {
      const empty = document.createElement('span');
      empty.className = 'ft-scorer-chip is-muted';
      empty.textContent = 'NO GOALS SCORED';
      dom.ftScorers.appendChild(empty);
    } else {
      for (const g of snap.goals) {
        const chip = document.createElement('span');
        chip.className = `ft-scorer-chip is-${g.team}`;
        chip.textContent = `${g.minute}' ${g.scorerShort}`;
        dom.ftScorers.appendChild(chip);
      }
    }

    const st = snap.stats;
    dom.ftPossHome.textContent = `${st.possession.home}%`;
    dom.ftPossAway.textContent = `${st.possession.away}%`;
    dom.ftShotsHome.textContent = `${st.shots.home} (${st.shotsOnTarget.home})`;
    dom.ftShotsAway.textContent = `${st.shots.away} (${st.shotsOnTarget.away})`;
    dom.ftPassHome.textContent = `${st.passAccuracy.home}%`;
    dom.ftPassAway.textContent = `${st.passAccuracy.away}%`;
    dom.ftStamHome.textContent = `${st.staminaEfficiency.home}%`;
    dom.ftStamAway.textContent = `${st.staminaEfficiency.away}%`;

    setBar(dom.barPoss, st.possession.home, st.possession.away);
    setBar(dom.barShots, st.shots.home, st.shots.away);
    setBar(dom.barPass, st.passAccuracy.home, st.passAccuracy.away);
    setBar(dom.barStam, st.staminaEfficiency.home, st.staminaEfficiency.away);
  }

  for (const btn of dom.lengthButtons) {
    btn.addEventListener('click', () => {
      sound.unlock();
      const id = btn.dataset.matchLength;
      engine.setOptions({ matchLength: id });
      for (const b of dom.lengthButtons) b.classList.toggle('is-selected', b.dataset.matchLength === id);
    });
  }
  for (const btn of dom.diffButtons) {
    btn.addEventListener('click', () => {
      sound.unlock();
      const id = btn.dataset.difficulty;
      engine.setOptions({ difficulty: id });
      for (const b of dom.diffButtons) b.classList.toggle('is-selected', b.dataset.difficulty === id);
    });
  }

  dom.btnKickoff.addEventListener('click', () => { sound.unlock(); engine.startMatch(); syncHud(); });
  dom.btnResume.addEventListener('click', () => { engine.paused = false; syncHud(); });
  dom.btnRestartPause.addEventListener('click', () => { sound.unlock(); engine.startMatch(); syncHud(); });
  dom.btnPlayAgain.addEventListener('click', () => { sound.unlock(); engine.startMatch(); syncHud(); });
  dom.btnGoldenGoal.addEventListener('click', () => { sound.unlock(); engine.startGoldenGoal(); syncHud(); });
  dom.muteBtn.addEventListener('click', () => { sound.unlock(); sound.toggleMute(); syncHud(); });

  window.addEventListener('resize', () => renderer.resize());
  window.addEventListener('pointerdown', () => sound.unlock(), { once: true });
  window.addEventListener('keydown', () => sound.unlock(), { once: true });

  const renderFrame = () => renderer.render(engine);
  window.__GAME_DEBUG = createDebugBridge(engine, syncHud, renderFrame);

  const shotParam = new URLSearchParams(window.location.search).get('shot');
  if (shotParam) {
    applyShotPreset(engine, shotParam);
    syncHud();
    renderFrame();
    window.__SHOT_READY = true;
    return;
  }

  let lastTime = performance.now(), accumulator = 0;
  function frame(now) {
    const rawDt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    input.step(rawDt);
    accumulator += rawDt;

    let stepped = false;
    while (accumulator >= PHYSICS.fixedDt) {
      const fi = input.consumeFrame();
      if (fi.muteRequested) { sound.unlock(); sound.toggleMute(); }
      if (engine.state === 'title' && fi.confirmRequested) { sound.unlock(); engine.startMatch(); }
      else engine.step(PHYSICS.fixedDt, fi);
      accumulator -= PHYSICS.fixedDt;
      stepped = true;
    }
    if (stepped) syncHud();
    renderFrame();
    requestAnimationFrame(frame);
  }

  syncHud();
  renderFrame();
  requestAnimationFrame(frame);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
