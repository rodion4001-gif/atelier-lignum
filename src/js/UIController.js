import { caseTexture } from './CaseTextures.js';

const cases = [
  { name: '1974 José Ramírez Classical', work: 'Выравнивание и полировка ладов.', duration: '21 день', iso: 'P21D' },
  { name: '1968 Martin D-28', work: 'Правка угла грифа, переклейка бриджа, замена ладов.', duration: '28 дней', iso: 'P28D' },
  { name: 'Мастеровая концертная гитара', work: 'Подгонка порожков и полировка ладов.', duration: '16 дней', iso: 'P16D' },
];
const services = [
  ['Переклейка бриджа', 6500, 10500, 3, 5],
  ['Neck Reset / правка грифа', 18000, 28500, 8, 14],
  ['Замена и закатка ладов', 11000, 17500, 4, 8],
  ['Полировка ладов', 13500, 22000, 7, 12],
];

const electricCases = [
  { name: 'Бридж', work: 'Посадка бриджа и регулировка высоты струн.', image: 'bridge' },
  { name: 'Звукосниматели', work: 'Проверка электроники и установка звукоснимателей.', image: 'pickups' },
  { name: 'Лады', work: 'Удаление окисления и полировка рабочей поверхности.', image: 'frets' },
];
const electricServices = [
  ['Ремонт и настройка бриджа', 6500, 10500, 3, 5],
  ['Диагностика электроники', 2500, 4500, 1, 3],
  ['Замена звукоснимателя', 4000, 7500, 2, 4],
  ['Полировка ладов', 13500, 22000, 7, 12],
];

export class UIController {
  constructor(scrollTo, reducedMotion, electric) {
    this.createCases(electric ? electricCases : cases);
    this.createCalculator(electric ? electricServices : services);
    this.bindBooking(scrollTo);
    if (!reducedMotion && matchMedia('(pointer:fine)').matches) this.bindCursor();
  }

  createCases(items) {
    const grid = document.querySelector('#cases');
    for (const [i, item] of items.entries()) {
      const card = document.createElement('article');
      card.className = 'case';
      card.innerHTML = `<div class="comparison">
        <img class="after" alt=""><img class="before" alt="">
        <span class="divider" aria-hidden="true"></span>
        <small class="before-label" aria-hidden="true">До</small><small class="after-label" aria-hidden="true">После</small>
        <input type="range" min="0" max="100" value="50" aria-label="Сравнение до и после: ${item.name}">
      </div><div class="case-copy"><h3>${item.name}</h3><p>${item.work}</p></div>`;
      if (item.iso) {
        const duration = document.createElement('time');
        duration.dateTime = item.iso;
        duration.textContent = item.duration;
        card.lastElementChild.append(duration);
      }
      const comparison = card.firstElementChild;
      const range = comparison.querySelector('input');
      range.addEventListener('input', () => {
        comparison.style.setProperty('--split', range.value + '%');
        range.setAttribute('aria-valuetext', range.value + '% до реставрации');
      });
      const observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        for (const side of ['after', 'before']) {
          comparison.querySelector('.' + side).src = item.image
            ? import.meta.env.BASE_URL + 'electric/' + item.image + '-' + side + '.webp'
            : caseTexture(i, side === 'before');
        }
        observer.disconnect();
      }, { rootMargin: '250px' });
      grid.append(card);
      observer.observe(comparison);
    }
  }

  createCalculator(services) {
    const fields = document.querySelector('#options');
    const currency = new Intl.NumberFormat('ru-RU');
    const price = document.querySelector('#price');
    const days = document.querySelector('#days');
    for (const [index, [name]] of services.entries()) {
      const label = document.createElement('label');
      const option = document.createElement('input');
      option.type = 'checkbox';
      option.value = index;
      label.append(option, name);
      fields.append(label);
    }
    fields.addEventListener('change', () => {
      const totals = [0, 0, 0, 0];
      for (const { value } of fields.querySelectorAll(':checked')) {
        services[value].slice(1).forEach((amount, index) => { totals[index] += amount; });
      }
      const [low, high, quick, slow] = totals;
      price.value = low ? currency.format(low) + '–' + currency.format(high) + ' ₽' : '0 ₽';
      days.value = quick ? quick + '–' + slow : '—';
    });
  }

  bindBooking(scrollTo) {
    const form = document.querySelector('#booking-form');
    const buttons = document.querySelectorAll('[data-book]');
    const booking = form.closest('.booking');
    if (import.meta.env.MODE === 'pages') {
      booking.hidden = true;
      const calculator = document.querySelector('.calculator');
      for (const button of buttons) {
        button.firstChild.textContent = 'Оценить ремонт ';
        button.addEventListener('click', () => scrollTo(calculator));
      }
      const estimate = document.querySelector('.estimate-heading');
      estimate.lastElementChild.textContent = 'Выберите работы для предварительной оценки. В этой версии онлайн-запись недоступна.';
      return;
    }
    const dialog = document.querySelector('#confirmation');
    const submit = form.querySelector('[type=submit]');
    const error = form.querySelector('.form-error');
    buttons.forEach((button) => {
      button.addEventListener('click', () => scrollTo(booking));
    });
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const details = Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, value.trim()]));
      if (Object.values(details).some((value) => !value)) {
        error.textContent = 'Заполните все поля.';
        return;
      }
      submit.disabled = true;
      error.textContent = '';
      try {
        const response = await fetch('/api/bookings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(details),
        });
        if (!response.ok) throw new Error('Booking failed');
        form.reset();
        dialog.showModal();
      } catch {
        error.textContent = 'Не удалось сохранить заявку. Попробуйте ещё раз.';
      } finally {
        submit.disabled = false;
      }
    });
  }

  bindCursor() {
    const cursor = document.querySelector('.cursor');
    addEventListener('pointermove', (event) => {
      const target = event.target.closest('.button, .scroll-link, nav a');
      let { clientX: x, clientY: y } = event;
      if (target) {
        const rect = target.getBoundingClientRect();
        x += (rect.left + rect.width / 2 - x) * .35;
        y += (rect.top + rect.height / 2 - y) * .35;
      }
      cursor.style.transform = `translate3d(${x}px,${y}px,0)`;
      cursor.classList.toggle('magnetic', Boolean(target));
      cursor.classList.add('visible');
    }, { passive: true });
    document.addEventListener('pointerleave', () => cursor.classList.remove('visible'));
  }
}
