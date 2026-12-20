const SCREENS = 2.2;
const MIN_HOLD = 1.4;
const FIRST_HOLD = 0.45;
const OPEN_SPAN = 0.4;
const PROMPT = 2;
const TYPED_AT = 0.3;
const REPLY_AT = 0.36;
const STEPS_AT = 0.46;
const STEPS_END = 0.94;

const clamp = (v) => Math.min(1, Math.max(0, v));

const commands = (section) =>
  [...section.querySelectorAll('.tty[data-cmd]')].map((tty) => {
    const input = tty.querySelector('.tty__in--big');
    const group = section.querySelector(`.stepgroup[data-cmd="${tty.dataset.cmd}"]`);
    return {
      input,
      reply: tty.querySelector('.tty__out'),
      replyLines: tty.querySelectorAll('br').length + 1,
      idle: tty.querySelector('.tty__in--idle'),
      length: input.textContent.length,
      group,
      steps: [...group.querySelectorAll('.steps li')],
    };
  });

function type(cmd, t, ready) {
  cmd.input.style.setProperty('--typed', ready ? PROMPT + Math.floor(clamp(t) * cmd.length) : -1);
  cmd.input.classList.toggle('is-typing', ready && t < 1);
}

const print = (cmd, lines) => cmd.reply.style.setProperty('--out', Math.min(1, lines / cmd.replyLines));

function reset(section, list) {
  section.classList.remove('is-live', 'is-pinned');
  section.querySelectorAll('.is-on, .is-now, .is-typing').forEach((el) => el.classList.remove('is-on', 'is-now', 'is-typing'));
  for (const { input, reply } of list) {
    input.style.removeProperty('--typed');
    reply.style.removeProperty('--out');
  }
}

/* The first reply line answers the command; the last one reports that the pipeline finished */
function renderCommand(cmd, k, ready) {
  type(cmd, k / TYPED_AT, ready);
  const replied = k >= REPLY_AT;
  const gap = (STEPS_END - STEPS_AT) / cmd.steps.length;
  const lit = k < STEPS_AT ? 0 : Math.min(cmd.steps.length, 1 + Math.floor((k - STEPS_AT) / gap));
  print(cmd, replied ? (lit === cmd.steps.length ? cmd.replyLines : 1) : 0);
  cmd.group.classList.toggle('is-on', replied);
  cmd.idle?.classList.toggle('is-on', k >= STEPS_END);
  cmd.steps.forEach((step, i) => {
    step.classList.toggle('is-on', i < lit);
    step.classList.toggle('is-now', i === lit - 1 && k < STEPS_END);
  });
}

/* The scene is taller than the screen: the inner hold keeps its top in view, the outer one its bottom */
export function pinRun(section, setBar) {
  const list = commands(section);
  const inner = section.parentElement;
  const outer = inner.parentElement;
  let spans = [];
  let skip = 0;
  let total = 1;
  const measure = () => {
    const height = section.offsetHeight;
    const view = innerHeight;
    const bottom = (cmd) => cmd.group.offsetTop + cmd.group.offsetHeight;
    skip = Math.max(0, bottom(list[0]) - view);
    const travel = Math.max(0, height - view - skip);
    const hold = Math.max(SCREENS * view - travel, MIN_HOLD * view);
    const first = hold * FIRST_HOLD;
    const open = first + Math.min(travel, Math.max(0, bottom(list[1]) - view - skip));
    total = hold + travel;
    spans = [[0, first], [open, open + OPEN_SPAN * view], [open + OPEN_SPAN * view, total]];
    section.style.top = `${-skip}px`;
    inner.style.height = `${height + first}px`;
    inner.style.top = `${Math.min(0, view - height) - first}px`;
    outer.style.height = `${height + hold}px`;
  };
  const render = ({ progress }) => {
    const at = progress * total;
    section.classList.toggle('is-live', progress < 1);
    list.forEach((cmd, i) => renderCommand(cmd, clamp((at - spans[i][0]) / (spans[i][1] - spans[i][0])), at >= spans[i][0]));
    setBar(progress);
  };
  for (const el of [section, inner]) el.classList.add('is-pinned');
  measure();
  ScrollTrigger.addEventListener('refreshInit', measure);
  ScrollTrigger.create({
    trigger: outer,
    start: () => `top+=${skip} top`,
    end: () => `+=${total}`,
    onUpdate: render,
    onRefresh: render,
  });
  return () => {
    ScrollTrigger.removeEventListener('refreshInit', measure);
    inner.classList.remove('is-pinned');
    for (const el of [section, inner, outer]) el.style.cssText = '';
    reset(section, list);
  };
}

export function passRun(section, setBar) {
  const list = commands(section);
  const track = (trigger, start, end, fn) => ScrollTrigger.create({ trigger, start, end, onUpdate: fn, onRefresh: fn });
  for (const cmd of list) {
    track(cmd.input, 'top 82%', 'top 58%', ({ progress }) => type(cmd, progress, progress > 0));
    track(cmd.reply, 'top 62%', 'bottom 56%', ({ progress }) => print(cmd, Math.ceil(progress * cmd.replyLines)));
    for (const step of cmd.steps) {
      track(step, 'top 55%', 'bottom 55%', ({ progress, isActive }) => {
        step.classList.toggle('is-on', progress > 0);
        step.classList.toggle('is-now', isActive);
      });
    }
  }
  track(section, 'top bottom', 'bottom 40%', ({ progress }) => section.classList.toggle('is-live', progress < 1));
  track(section, 'top bottom', 'top 35%', ({ progress }) => setBar(progress));
  return () => reset(section, list);
}
