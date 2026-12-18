'use strict';

const page = document.querySelector('main');
const { mode, pagePath, apiPath, id, nameKey } = page.dataset;
const message = document.querySelector('#message');
const recordUrl = `${apiPath}/${encodeURIComponent(id)}`;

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

function detailUrl(recordId) {
  return `${pagePath}/${encodeURIComponent(recordId)}`;
}

function showList(records) {
  const table = page.querySelector('table');
  const keys = [...table.querySelectorAll('th')].map(header => header.dataset.key);
  const rows = table.querySelector('tbody');

  for (const record of records) {
    const row = rows.insertRow();
    for (const key of keys) {
      const cell = row.insertCell();
      if (key === nameKey) {
        const link = document.createElement('a');
        link.href = detailUrl(record.id);
        link.textContent = record[key];
        cell.append(link);
      } else {
        cell.textContent = record[key];
      }
    }
  }

  table.hidden = records.length === 0;
  page.querySelector('#empty').hidden = records.length > 0;
}

function showRecord(record) {
  for (const element of page.querySelectorAll('[data-field]')) {
    const value = record[element.dataset.field];
    element.textContent = value === '' ? '未記入' : value;
  }
  page.querySelector('dl').hidden = false;
}

function connectForm(form) {
  const button = form.querySelector('button');
  button.disabled = false;

  form.addEventListener('submit', async event => {
    event.preventDefault();
    message.hidden = true;
    button.disabled = true;

    try {
      if (mode === 'delete') {
        await request(recordUrl, { method: 'DELETE' });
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
      window.location.assign(detailUrl(record.id));
    } catch (error) {
      showError(error);
      button.disabled = false;
    }
  });
}

async function start() {
  if (mode === 'list') {
    showList(await request(apiPath));
    return;
  }
  if (mode === 'new') {
    connectForm(page.querySelector('form'));
    return;
  }

  const record = await request(recordUrl);
  if (mode === 'edit') {
    const form = page.querySelector('form');
    for (const input of form.querySelectorAll('[name]')) {
      input.value = record[input.name];
    }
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
