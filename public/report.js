'use strict';

const page = document.querySelector('main');
const { mode, pagePath, apiPath, id, nameKey } = page.dataset;
const notice = document.querySelector('#notice');
const message = document.querySelector('#message');
const recordUrl = `${apiPath}/${encodeURIComponent(id)}`;
const NOTICE_KEY = 'reportNotice';

async function request(url, options) {
  let response;
  try {
    response = await fetch(url, options);
  } catch {
    throw new Error('サーバーに接続できませんでした。サーバーが起動しているか確認してください。');
  }
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || '処理に失敗しました。');
  return data;
}

function showError(error) {
  message.textContent = error instanceof SyntaxError ? 'サーバーからデータを取得できませんでした。' : error.message;
  message.hidden = false;
}

function setNotice(text) {
  try {
    sessionStorage.setItem(NOTICE_KEY, text);
  } catch {}
}

function showSavedNotice() {
  if (!notice) return;
  try {
    const text = sessionStorage.getItem(NOTICE_KEY);
    if (!text) return;
    sessionStorage.removeItem(NOTICE_KEY);
    notice.textContent = text;
    notice.hidden = false;
  } catch {}
}

function detailUrl(recordId) {
  return `${pagePath}/${encodeURIComponent(recordId)}`;
}

function createCategoryBadge(value) {
  const badge = document.createElement('span');
  badge.className = value === '体操' ? 'badge badge-gym' : 'badge badge-judo';
  badge.textContent = value;
  return badge;
}

function todayDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function setupList(allRecords) {
  const table = page.querySelector('table');
  const keys = [...table.querySelectorAll('th')].map(header => header.dataset.key);
  const rows = table.querySelector('tbody');
  const controls = page.querySelector('#list-controls');
  const countLabel = page.querySelector('#list-count');
  const emptyMessage = page.querySelector('#empty');
  const noMatchMessage = page.querySelector('#no-match');
  const filterButtons = [...page.querySelectorAll('[data-filter-category]')];
  const searchInput = page.querySelector('#search-input');
  const sortSelect = page.querySelector('#sort-select');

  let activeCategory = '';

  function render() {
    const keyword = searchInput.value.trim().toLowerCase();
    const order = sortSelect.value;

    const filtered = allRecords.filter(record => {
      if (activeCategory && record.category !== activeCategory) return false;
      if (!keyword) return true;
      return Object.values(record).some(v => String(v).toLowerCase().includes(keyword));
    });

    filtered.sort((a, b) => {
      if (order === 'id-desc') return b.id - a.id;
      if (order === 'name-asc') return String(a[nameKey]).localeCompare(String(b[nameKey]), 'ja');
      if (order === 'date-desc') return String(b.date).localeCompare(String(a.date)) || b.id - a.id;
      if (order === 'date-asc') return String(a.date).localeCompare(String(b.date)) || a.id - b.id;
      return a.id - b.id;
    });

    rows.replaceChildren();
    for (const record of filtered) {
      const row = rows.insertRow();
      for (const key of keys) {
        const cell = row.insertCell();
        if (key === nameKey) {
          const link = document.createElement('a');
          link.href = detailUrl(record.id);
          link.textContent = record[key];
          cell.append(link);
        } else if (key === 'category') {
          cell.append(createCategoryBadge(record[key]));
        } else {
          cell.textContent = record[key];
        }
      }
    }

    const hasAny = allRecords.length > 0;
    const isFiltered = activeCategory !== '' || keyword !== '';
    controls.hidden = !hasAny;
    emptyMessage.hidden = hasAny;
    noMatchMessage.hidden = !hasAny || filtered.length > 0;
    table.hidden = filtered.length === 0;
    countLabel.hidden = !hasAny;
    if (hasAny) {
      countLabel.textContent = isFiltered
        ? `全 ${allRecords.length} 件中 ${filtered.length} 件を表示`
        : `全 ${allRecords.length} 件`;
    }
  }

  for (const btn of filterButtons) {
    btn.addEventListener('click', () => {
      activeCategory = btn.dataset.filterCategory;
      for (const other of filterButtons) {
        other.classList.toggle('is-active', other === btn);
      }
      render();
    });
  }
  searchInput.addEventListener('input', render);
  sortSelect.addEventListener('change', render);

  render();
}

function showRecord(record) {
  for (const element of page.querySelectorAll('[data-field]')) {
    const key = element.dataset.field;
    const value = record[key];
    if (key === 'category') {
      element.replaceChildren(createCategoryBadge(value));
    } else {
      element.textContent = value === '' ? '未記入' : value;
    }
  }
  page.querySelector('dl').hidden = false;
}

function connectCharCounts(form) {
  for (const input of form.querySelectorAll('[maxlength]')) {
    const counter = form.querySelector(`[data-count-for="${input.name}"]`);
    if (!counter) continue;
    const update = () => {
      counter.textContent = `${input.value.length} / ${input.maxLength}文字`;
    };
    input.addEventListener('input', update);
    update();
  }
}

function connectForm(form) {
  const button = form.querySelector('button[type="submit"]');
  button.disabled = false;

  form.addEventListener('submit', async event => {
    event.preventDefault();
    message.hidden = true;
    button.disabled = true;

    try {
      if (mode === 'delete') {
        await request(recordUrl, { method: 'DELETE' });
        setNotice('削除しました。');
        window.location.assign(pagePath);
        return;
      }

      const values = Object.fromEntries(new FormData(form));
      if (form.elements.namedItem('count')) {
        values.count = form.elements.namedItem('count').valueAsNumber;
      }
      const record = await request(mode === 'new' ? apiPath : recordUrl, {
        method: mode === 'new' ? 'POST' : 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      setNotice(mode === 'new' ? '登録しました。' : '変更を保存しました。');
      window.location.assign(detailUrl(record.id));
    } catch (error) {
      showError(error);
      button.disabled = false;
    }
  });
}

async function start() {
  showSavedNotice();

  if (mode === 'list') {
    setupList(await request(apiPath));
    return;
  }
  if (mode === 'new') {
    const form = page.querySelector('form');
    const dateInput = form.querySelector('input[type="date"]');
    if (dateInput && !dateInput.value) {
      dateInput.value = todayDateString();
    }
    connectCharCounts(form);
    connectForm(form);
    return;
  }

  const record = await request(recordUrl);
  if (mode === 'edit') {
    const form = page.querySelector('form');
    for (const input of form.querySelectorAll('[name]')) {
      input.value = record[input.name];
    }
    connectCharCounts(form);
    connectForm(form);
    return;
  }

  showRecord(record);
  if (mode === 'detail') {
    page.querySelector('#record-actions').hidden = false;
  } else {
    connectForm(page.querySelector('form'));
  }
}

start().catch(showError);
