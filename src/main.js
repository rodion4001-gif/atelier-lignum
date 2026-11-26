import 'lenis/dist/lenis.css';
import './styles/main.css';
import './styles/electric.css';
import { createChoreography } from './js/ScrollChoreography.js';
import { UIController } from './js/UIController.js';

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const electric = document.body.dataset.instrument === 'electric';
const loader = document.querySelector('#loader');
const setProgress = (progress) => {
  loader.querySelector('output').value = Math.round(progress) + '%';
  loader.querySelector('i').style.transform = 'scaleX(' + progress / 100 + ')';
};
const { pose, scrollTo } = createChoreography(reducedMotion, electric);
new UIController(scrollTo, reducedMotion, electric);

async function init() {
  try {
    const [{ Experience }, Guitar] = await Promise.all([
      import('./js/Experience.js'),
      electric
        ? import('./js/ElectricGuitarController.js').then(({ ElectricGuitarController }) => ElectricGuitarController)
        : import('./js/GuitarController.js').then(({ GuitarController }) => GuitarController),
    ]);
    const experience = new Experience(document.querySelector('#webgl-canvas'), reducedMotion, electric);
    const guitar = new Guitar(reducedMotion);
    await guitar.load(setProgress);
    setProgress(100);
    experience.start(guitar, pose);
    await new Promise((resolve) => requestAnimationFrame(resolve));
  } catch (error) {
    console.warn('Используется статичное представление гитары.', error.message);
    document.body.classList.add('no-webgl');
    document.querySelector('#model-fallback').src = import.meta.env.BASE_URL + (electric ? 'electric/amp-poster.webp' : 'guitar-poster.webp');
    document.querySelector('.instrument-caption small').textContent = 'После реставрации';
  } finally {
    loader.classList.add('done');
  }
}

init();
