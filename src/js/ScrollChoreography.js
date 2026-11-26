import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export function createChoreography(reducedMotion, electric) {
  const middle = electric ? '#electronics' : '#neck';
  const pose = { bridge: .84, neck: 0, tuning: 0, strings: 0, fretPolish: 0, distance: 4.67, focus: .07, orbit: .14, x: .38, y: -.025, roll: -.27, turn: -.06, rim: 3.1, glint: 0, sweep: 0 };
  if (electric) Object.assign(pose, { pickups: 1, bridgeTighten: 0, centerX: 0, neck: 1, distance: 5.13, focus: -.075, x: .43, y: .003, orbit: .10, roll: -.08 });
  else Object.assign(pose, { bridgeGlue: 0, neckGlue: 0 });
  const lenis = reducedMotion ? null : new Lenis({ anchors: true, smoothWheel: true, lerp: .105 });
  if (lenis) {
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
    const dialog = document.querySelector('dialog');
    dialog.addEventListener('close', () => lenis.start());
    new MutationObserver(() => { if (dialog.open) lenis.stop(); }).observe(dialog, { attributes: true, attributeFilter: ['open'] });
  }

  const meter = document.querySelector('.page-progress');
  const indicator = document.querySelector('#restore-progress');
  const updateMeter = (progress) => {
    const value = Math.round(progress * 100);
    meter.firstElementChild.style.transform = 'scaleX(' + progress + ')';
    meter.setAttribute('aria-valuenow', value);
    indicator.value = value + '%';
  };
  ScrollTrigger.create({ start: 0, end: 'max', onUpdate: ({ progress }) => updateMeter(progress) });

  const acts = [
    ['.hero', 'hero'], ['#process', 'bridge'], [middle, electric ? 'electronics' : 'neck'],
    ['#finish', 'finish'], ['#works', 'works'], ['#estimate', 'estimate'],
  ];
  for (const [selector, name] of acts) {
    const show = () => { document.body.dataset.act = name; };
    ScrollTrigger.create({ trigger: selector, start: 'top center', end: 'bottom center', onEnter: show, onEnterBack: show });
  }
  document.body.dataset.act ||= 'hero';

  if (reducedMotion) {
    Object.assign(pose, { bridge: 1, neck: 1, tuning: 1, strings: 1, fretPolish: 1, roll: -.17 });
    if (electric) Object.assign(pose, { roll: -.08, bridgeTighten: 1 });
    document.querySelector('.instrument-caption small').textContent = 'После реставрации';
  } else {
    const timeline = gsap.timeline({
      defaults: { ease: 'sine.inOut' },
      scrollTrigger: { trigger: 'main', start: 'top top', end: 'bottom bottom', scrub: true, invalidateOnRefresh: true },
    });
    const weights = {
      '#process': [0, .36, .51, .66, .83, .99],
      [middle]: electric ? [0, .47, .72, .95] : [0, .31, .49, .75, .98],
      '#finish': [0, .47, .75, .97], '#works': [0, .53, .99],
    };
    const animate = () => {
      const progress = timeline.scrollTrigger.progress;
      timeline.progress(0).clear();
      const full = Math.max(1, document.querySelector('main').offsetHeight - innerHeight);
      const at = (selector, mark) => {
        const node = document.querySelector(selector);
        const offset = node.offsetHeight * weights[selector][mark] - innerHeight * .65;
        return Math.min(1, Math.max(0, (node.offsetTop + offset) / full));
      };
      const tween = (selector, from, to, values) => {
        const begin = at(selector, from);
        timeline.to(pose, { ...values, duration: Math.max(.001, at(selector, to) - begin) }, begin);
      };
      timeline.to({}, { duration: 1 }, 0);
      tween('#process', 0, 1, { distance: electric ? 2.28 : 2.44, focus: -.56, x: -.43, y: .025, orbit: electric ? -.52 : -.37, roll: -.12, bridge: 0, sweep: .7 });
      tween('#process', 2, 3, { bridge: 1, glint: 1.45 });
      tween('#process', 3, 5, { glint: 0, sweep: 1 });
      if (electric) {
        tween('#process', 0, 1, { centerX: -.62 });
        tween('#process', 3, 5, { bridgeTighten: 1 });
        tween(middle, 0, 1, { focus: -.40, x: .43, distance: 2.65, orbit: .42, roll: .10, pickups: 0 });
        tween(middle, 1, 2, { pickups: 1 });
      } else {
        tween('#process', 1, 2, { bridgeGlue: 1 });
        tween('#process', 3, 5, { bridgeGlue: 2 });
        tween(middle, 0, 1, { focus: -.083, x: .46, distance: 2.38, orbit: .43, roll: .09 });
        tween(middle, 1, 2, { neckGlue: 1 });
        tween(middle, 2, 3, { neck: 1 });
        tween(middle, 3, 4, { neckGlue: 2 });
      }
      tween('#finish', 0, 1, { focus: .34, distance: 2.64, x: -.41, orbit: -.23, roll: -.11 });
      tween('#finish', 1, 2, { tuning: 1, rim: 5.5 });
      tween('#finish', 1, 3, { fretPolish: 1 });
      tween('#finish', 0, 3, { strings: 1 });
      if (electric) {
        tween('#works', 0, 1, { centerX: 0, focus: -.075, distance: 5.13, x: -.33, roll: -.08, orbit: .10, rim: 3.2 });
      } else {
        tween('#works', 0, 1, { focus: 0, distance: 4, x: -.66, roll: -.22, orbit: .14, rim: 3.2 });
        tween('#works', 0, 2, { turn: -.61 });
      }
      timeline.progress(progress);
    };
    animate();
    ScrollTrigger.addEventListener('refreshInit', animate);
  }

  return { pose, scrollTo: (target) => {
    if (lenis) lenis.scrollTo(target, { offset: -95, onComplete: () => target.querySelector('input').focus({ preventScroll: true }) });
    else {
      target.scrollIntoView();
      target.querySelector('input').focus({ preventScroll: true });
    }
  } };
}
