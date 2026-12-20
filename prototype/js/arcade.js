import { createGame } from './coding-survival-game.js';

const pad = (n) => String(n).padStart(4, '0');

export function mountArcade({ dialog, opener, reduced, seconds, onToggle }) {
  const $ = (sel) => dialog.querySelector(sel);
  const out = {
    score: $('[data-score]'),
    threat: $('[data-threat]'),
    time: $('[data-time]'),
    cmd: $('[data-cmd]'),
    topic: $('[data-topic]'),
    code: $('[data-code]'),
    log: $('[data-log]'),
  };
  const buttons = [...dialog.querySelectorAll('[data-answer]')];
  const again = $('[data-restart]');
  const set = (el, v) => {
    if (el.textContent !== v) el.textContent = v;
  };
  const lock = (on) => buttons.forEach((b) => b.setAttribute('aria-disabled', String(on)));

  const handlers = {
    start() {
      dialog.dataset.phase = 'typing';
      again.hidden = true;
      set(out.topic, 'Asking Gemini for a question…');
      set(out.code, '');
      set(out.log, '');
      buttons.forEach((b) => {
        b.querySelector('span').textContent = '…';
        delete b.dataset.state;
      });
      lock(true);
    },
    question(s) {
      dialog.dataset.phase = 'question';
      set(out.topic, `Q${s.qn} · ${s.q.topic} · What does this print?`);
      set(out.code, s.q.code);
      buttons.forEach((b, i) => {
        b.querySelector('span').textContent = s.q.answers[i];
        delete b.dataset.state;
      });
      lock(false);
    },
    result(s) {
      dialog.dataset.phase = 'feedback';
      lock(true);
      buttons[s.q.correct].dataset.state = 'right';
      if (!s.lastRight) buttons[s.pick].dataset.state = 'wrong';
      set(
        out.log,
        s.lastRight
          ? `Correct. Defences hold: the coil zaps the nearest skeleton. +100`
          : `Wrong, it prints ${s.q.answers[s.q.correct]}. Threat up, the skeletons speed up.`,
      );
    },
    end(s) {
      dialog.dataset.phase = s.phase;
      lock(true);
      again.hidden = false;
      set(out.log, s.phase === 'won' ? `YOU ESCAPED with ${pad(s.score)} points.` : 'GAME OVER. A skeleton reached the desk.');
      again.focus();
    },
    tick(s) {
      set(out.score, pad(s.score));
      set(out.threat, String(s.threat));
      set(out.time, String(Math.max(0, Math.ceil(s.left))));
      set(out.cmd, s.cmd.slice(0, Math.floor(s.typed)));
    },
  };

  const game = createGame($('.arcade__screen'), { mode: 'play', reduced, seconds, on: (type, s) => handlers[type]?.(s) });
  const restart = () => {
    const refocus = document.activeElement === again;
    game.restart();
    handlers.tick(game.state);
    if (refocus) buttons[0].focus();
  };

  buttons.forEach((b, i) => b.addEventListener('click', () => game.answer(i)));
  again.addEventListener('click', restart);
  $('.arcade__screen').addEventListener('click', () => game.ended() && restart());
  $('[data-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (e) => e.target === dialog && dialog.close());
  document.addEventListener('keydown', (e) => {
    if (!dialog.open || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key >= '1' && e.key <= '3') game.answer(Number(e.key) - 1);
    else if ((e.key === 'r' || e.key === 'R') && game.ended()) restart();
  });
  dialog.addEventListener('close', () => {
    game.pause();
    document.documentElement.classList.remove('is-locked');
    onToggle(false);
    opener.focus();
  });

  return {
    open() {
      document.documentElement.classList.add('is-locked');
      dialog.showModal();
      onToggle(true);
      restart();
      game.run();
    },
  };
}
