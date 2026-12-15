/* =====================================================
   «Доброта рядом» — главная логика сайта
   Пожертвования проходят по ссылке сбора Т-Банка
   ===================================================== */

'use strict';

/* ===== Платёжная ссылка сбора (Т-Банк) ===== */
var PAY_URL = 'https://t.tb.ru/pm_short/Aa8WPHTZ5aQ';

/* ===== Данные ===== */
var DIRECTIONS = {
  people: 'Помощь людям',
  animals: 'Спасение животных',
  children: 'Помощь болеющим детям'
};

/* Базовая статистика (для локального отображения) */
var SEED_STATS = {
  raised: 48600000,
  people: 128400,
  animals: 46700,
  children: 5240
};

var SEED_ROWS = [
  { date: '15.12.2026', dir: 'children', desc: 'Курс химиотерапии — Серёжа, 7 лет', amount: 45000, type: 'in' },
  { date: '14.12.2026', dir: 'animals', desc: 'Корм для приюта «Хвостик», 1,5 т', amount: 62000, type: 'in' },
  { date: '13.12.2026', dir: 'animals', desc: 'Операция кошки Маруси', amount: -81000, type: 'out' },
  { date: '12.12.2026', dir: 'people', desc: 'Помощь семье после пожара: техника', amount: -58000, type: 'out' },
  { date: '11.12.2026', dir: 'children', desc: 'Диагностика в НМИЦ, Анастасия, 4 года', amount: 37500, type: 'in' },
  { date: '10.12.2026', dir: 'animals', desc: 'Лекарства и витамины для приютов', amount: -23000, type: 'out' },
  { date: '09.12.2026', dir: 'people', desc: 'Продукты и лекарства для 12 пожилых', amount: -31000, type: 'out' },
  { date: '08.12.2026', dir: 'people', desc: 'Срочный сбор: семья из 4 человек', amount: 24600, type: 'in' }
];

/* ===== Утилиты ===== */
function $(sel, root) { return (root || document).querySelector(sel); }
function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
function fmtMoney(n) {
  return new Intl.NumberFormat('ru-RU').format(Math.round(n)) + ' ₽';
}
function fmtInt(n) {
  return new Intl.NumberFormat('ru-RU').format(Math.round(n));
}
function todayStr() {
  var d = new Date();
  var dd = String(d.getDate()).padStart(2, '0');
  var mm = String(d.getMonth() + 1).padStart(2, '0');
  return dd + '.' + mm + '.' + d.getFullYear();
}

/* ===== Хранилище ===== */
var STORE_KEY = 'charity_state_v1';

function loadState() {
  try {
    var raw = localStorage.getItem(STORE_KEY);
    if (!raw) return null;
    var s = JSON.parse(raw);
    if (!s || s.v !== 1) return null;
    return s;
  } catch (e) { return null; }
}

function saveState() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify({
      v: 1,
      stats: state.stats,
      rows: state.rows
    }));
  } catch (e) { /* приватный режим — просто не сохраняем */ }
}

var state = (function () {
  var saved = loadState();
  if (saved && saved.stats && saved.rows) {
    return { stats: saved.stats, rows: saved.rows };
  }
  return {
    stats: Object.assign({}, SEED_STATS),
    rows: SEED_ROWS.slice()
  };
})();

/* ===== Тост ===== */
var toastEl = $('#toast');
var toastTimer = null;

function toast(msg) {
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () {
    toastEl.classList.remove('is-on');
  }, 3200);
}

/* ===== Мобильное меню ===== */
(function () {
  var burger = $('#burger');
  var nav = $('#nav');
  if (!burger || !nav) return;

  burger.addEventListener('click', function () {
    var open = nav.classList.toggle('is-open');
    burger.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', open ? 'true' : 'false');
  });

  nav.addEventListener('click', function (e) {
    if (e.target.closest('a')) {
      nav.classList.remove('is-open');
      burger.classList.remove('is-open');
    }
  });
})();

/* ===== Плавный скролл и активный пункт меню ===== */
(function () {
  var header = $('#header');

  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="#"]');
    if (!a) return;
    var id = a.getAttribute('href');
    if (!id || id === '#') return;
    var target = document.querySelector(id);
    if (!target) return;
    e.preventDefault();
    var top = target.getBoundingClientRect().top + window.scrollY - (header ? header.offsetHeight + 8 : 0);
    window.scrollTo({ top: Math.max(top, 0), behavior: 'smooth' });
    if (history.replaceState) history.replaceState(null, '', id);
  });

  var links = $$('.nav__link');
  if (!('IntersectionObserver' in window) || !links.length) return;

  var map = {};
  links.forEach(function (l) {
    var id = l.getAttribute('href');
    if (id && id.length > 1) map[id.slice(1)] = l;
  });

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (!en.isIntersecting) return;
      links.forEach(function (l) { l.classList.remove('is-active'); });
      var l = map[en.target.id];
      if (l) l.classList.add('is-active');
    });
  }, { rootMargin: '-45% 0px -50% 0px' });

  Object.keys(map).forEach(function (id) {
    var el = document.getElementById(id);
    if (el) io.observe(el);
  });
})();

/* ===== Плавное появление блоков ===== */
(function () {
  var items = $$('.reveal');
  if (!items.length) return;

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || !('IntersectionObserver' in window)) {
    items.forEach(function (el) { el.classList.add('is-visible'); });
    return;
  }

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.isIntersecting) {
        en.target.classList.add('is-visible');
        io.unobserve(en.target);
      }
    });
  }, { threshold: 0.12 });

  items.forEach(function (el) { io.observe(el); });

  /* Страховка: если что-то не всплыло за 12 секунд — показать */
  setTimeout(function () {
    items.forEach(function (el) { el.classList.add('is-visible'); });
  }, 12000);
})();

/* ===== Счётчики статистики ===== */
(function () {
  var nums = $$('.stat__num');
  if (!nums.length) return;

  function animate(el) {
    if (el.dataset.done === '1') return;
    el.dataset.done = '1';
    var target = Number(el.dataset.count || 0);
    var money = el.dataset.money === '1';
    var dur = 1400;
    var t0 = performance.now();

    function frame(t) {
      var p = Math.min((t - t0) / dur, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      var val = target * eased;
      el.textContent = money ? fmtMoney(val) : fmtInt(val);
      if (p < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  if (!('IntersectionObserver' in window)) {
    nums.forEach(animate);
    return;
  }

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.isIntersecting) { animate(en.target); io.unobserve(en.target); }
    });
  }, { threshold: 0.4 });

  nums.forEach(function (n) { io.observe(n); });
})();

/* ===== Прогресс-бары сборов ===== */
(function () {
  var bars = $$('.progress__bar');
  if (!bars.length) return;

  function fill(bar) {
    var pct = Math.max(0, Math.min(100, Number(bar.dataset.progress || 0)));
    requestAnimationFrame(function () { bar.style.width = pct + '%'; });
  }

  if (!('IntersectionObserver' in window)) { bars.forEach(fill); return; }

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.isIntersecting) { fill(en.target); io.unobserve(en.target); }
    });
  }, { threshold: 0.3 });

  bars.forEach(function (b) { io.observe(b); });
})();

/* ===== Таблица отчётности ===== */
function renderTable() {
  var body = $('#transparencyBody');
  if (!body) return;

  var monthIn = 0;
  state.rows.forEach(function (r) {
    if (r.amount > 0) monthIn += r.amount;
  });
  var inEl = $('#monthIn');
  if (inEl) inEl.textContent = fmtMoney(monthIn);

  body.innerHTML = '';

  state.rows.slice(0, 10).forEach(function (r) {
    var tr = document.createElement('tr');

    var tdDate = document.createElement('td');
    tdDate.textContent = r.date;

    var tdDir = document.createElement('td');
    var dirTag = document.createElement('span');
    dirTag.className = 'tag tag--' + (r.dir === 'people' ? 'warm' : r.dir === 'animals' ? 'green' : 'blue');
    dirTag.textContent = DIRECTIONS[r.dir] || r.dir;
    tdDir.appendChild(dirTag);

    var tdDesc = document.createElement('td');
    tdDesc.textContent = r.desc;

    var tdSum = document.createElement('td');
    tdSum.className = 'num';
    tdSum.textContent = (r.amount > 0 ? '+' : '−') + fmtMoney(Math.abs(r.amount));
    tdSum.style.color = r.amount > 0 ? 'var(--accent)' : '#c0492f';
    tdSum.style.fontWeight = '700';

    tr.appendChild(tdDate);
    tr.appendChild(tdDir);
    tr.appendChild(tdDesc);
    tr.appendChild(tdSum);
    body.appendChild(tr);
  });
}

/* ===== Экспорт отчёта в CSV ===== */
(function () {
  var btn = $('#btnExportReport');
  if (!btn) return;

  btn.addEventListener('click', function () {
    var rows = [['Дата', 'Направление', 'Описание', 'Тип', 'Сумма, ₽']];
    state.rows.forEach(function (r) {
      rows.push([
        r.date,
        DIRECTIONS[r.dir] || r.dir,
        r.desc,
        r.amount > 0 ? 'Поступление' : 'Расход',
        String(Math.abs(r.amount))
      ]);
    });

    var csv = '\uFEFF' + rows.map(function (r) {
      return r.map(function (c) {
        return '"' + String(c).replace(/"/g, '""') + '"';
      }).join(';');
    }).join('\r\n');

    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'otchet-dobrota-ryadom-' + todayStr().replace(/\./g, '-') + '.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);

    toast('Файл отчёта сохранён в загрузки');
  });
})();

/* ===== Модалки ===== */
function openModal(modal) {
  if (!modal) return;
  modal.classList.add('is-open');
  modal.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
}

function closeModal(modal) {
  if (!modal) return;
  modal.classList.remove('is-open');
  modal.setAttribute('aria-hidden', 'true');
  if (!$('.modal.is-open')) document.body.style.overflow = '';
}

$$('.modal').forEach(function (m) {
  m.addEventListener('click', function (e) {
    if (e.target.closest('[data-close]')) closeModal(m);
  });
});

document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape') {
    var open = $('.modal.is-open');
    if (open) closeModal(open);
  }
});

/* Политика */
(function () {
  var link = $('#policyLink');
  if (link) {
    link.addEventListener('click', function (e) {
      e.preventDefault();
      openModal($('#policyModal'));
    });
  }
})();

/* ===== Модалка пожертвования ===== */
(function () {
  var modal = $('#donateModal');
  if (!modal) return;

  var step1 = $('.step[data-step="1"]', modal);
  var step2 = $('.step[data-step="2"]', modal);
  var directionSelect = $('#directionSelect');
  var amountsBox = $('#amounts');
  var customAmount = $('#customAmount');
  var amountError = $('#amountError');
  var orderDirection = $('#orderDirection');
  var orderAmount = $('#orderAmount');
  var btnPay = $('#btnPay');
  var btnBack = $('#btnBack');
  var toStep2 = $('#toStep2');
  var agreeCheck = $('#agreeCheck');
  var payAmountValue = $('#payAmountValue');
  var btnCopyAmount = $('#btnCopyAmount');

  var amount = 1000;
  var direction = 'people';

  function syncPayLock() {
    if (!btnPay) return;
    var locked = !agreeCheck || !agreeCheck.checked;
    btnPay.classList.toggle('is-locked', locked);
    btnPay.setAttribute('aria-disabled', locked ? 'true' : 'false');
  }

  function setStep(n) {
    step1.hidden = n !== 1;
    step2.hidden = n !== 2;
    if (n === 2 && agreeCheck) {
      agreeCheck.checked = false;
      syncPayLock();
    }
  }

  if (agreeCheck) {
    agreeCheck.addEventListener('change', syncPayLock);
  }

  function getAmount() {
    var custom = Number(customAmount.value);
    if (customAmount.value.trim() !== '' && !Number.isNaN(custom)) return custom;
    return amount;
  }

  function validate() {
    var val = getAmount();
    if (Number.isNaN(val) || val < 10) {
      amountError.textContent = 'Минимальная сумма — 10 ₽';
      return false;
    }
    if (val > 15000) {
      amountError.textContent = 'Максимум — 15 000 ₽ за одну операцию (лимит СБП)';
      return false;
    }
    amountError.textContent = '';
    return true;
  }

  /* Кнопки сумм */
  if (amountsBox) {
    amountsBox.addEventListener('click', function (e) {
      var btn = e.target.closest('.amount');
      if (!btn) return;
      $$('.amount', amountsBox).forEach(function (b) { b.classList.remove('is-active'); });
      btn.classList.add('is-active');
      amount = Number(btn.dataset.amount);
      customAmount.value = '';
      amountError.textContent = '';
    });
  }

  if (customAmount) {
    customAmount.addEventListener('input', function () {
      if (customAmount.value.trim() !== '') {
        $$('.amount', amountsBox).forEach(function (b) { b.classList.remove('is-active'); });
      }
      amountError.textContent = '';
    });
  }

  /* Открытие модалки */
  document.addEventListener('click', function (e) {
    var trigger = e.target.closest('[data-open-donate]');
    if (!trigger) return;
    e.preventDefault();

    direction = trigger.dataset.direction || 'people';
    if (directionSelect) directionSelect.value = direction;

    /* Если сумма уже выбрана кнопкой-направлением — уважаем её */
    if (trigger.dataset.amount) {
      amount = Number(trigger.dataset.amount);
      $$('.amount', amountsBox).forEach(function (b) {
        b.classList.toggle('is-active', Number(b.dataset.amount) === amount);
      });
      customAmount.value = '';
    }

    setStep(1);
    openModal(modal);
  });

  if (directionSelect) {
    directionSelect.addEventListener('change', function () {
      direction = directionSelect.value;
    });
  }

  if (toStep2) {
    toStep2.addEventListener('click', function () {
      if (!validate()) return;
      var val = getAmount();
      direction = directionSelect ? directionSelect.value : direction;
      orderDirection.textContent = DIRECTIONS[direction] || 'Помощь';
      orderAmount.textContent = fmtMoney(val);
      if (payAmountValue) payAmountValue.textContent = fmtMoney(val);
      setStep(2);
    });
  }

  /* Копирование суммы — чтобы ввести её на странице Т-Банка без ошибок */
  if (btnCopyAmount) {
    btnCopyAmount.addEventListener('click', function () {
      var text = String(getAmount());
      var done = function () {
        toast('Сумма ' + fmtMoney(text) + ' скопирована — вставьте её на странице Т-Банка');
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text, done); });
      } else {
        fallbackCopy(text, done);
      }
    });
  }

  function fallbackCopy(text, done) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); }
    catch (e) { toast('Скопируйте сумму вручную: ' + text); }
    document.body.removeChild(ta);
  }

  if (btnBack) {
    btnBack.addEventListener('click', function () { setStep(1); });
  }

  /* Переход на страницу сбора Т-Банка */
  if (btnPay) {
    btnPay.addEventListener('click', function (e) {
      e.preventDefault();

      /* Без согласия с Пользовательским соглашением — не пускаем к оплате */
      if (!agreeCheck || !agreeCheck.checked) {
        toast('Отметьте согласие с Пользовательским соглашением');
        if (agreeCheck) agreeCheck.focus();
        return;
      }

      var val = getAmount();
      if (!validate()) { setStep(1); return; }

      /* Открываем защищённую страницу оплаты в новой вкладке */
      window.open(PAY_URL, '_blank', 'noopener');

      toast('Открывается страница Т-Банка — введите сумму ' + fmtMoney(val) + ' и подтвердите перевод');
    });
  }
})();

/* ===== Инициализация ===== */
renderTable();
