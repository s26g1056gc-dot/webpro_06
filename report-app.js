'use strict';

const path = require('node:path');
const express = require('express');
const app = express();

const categories = ['体操', '柔道'];
const techniques = [{
  id: 1,
  category: '体操',
  name: 'ゆか',
  description: '床の上で演技を行う体操の種目。',
  features: '演技の流れや着地を確認する。',
}];
const practices = [{
  id: 1,
  date: '2026-11-01',
  category: '柔道',
  content: '授業で習った動きの復習',
  count: 10,
  impression: '次回も同じ内容を確認したい。',
}];
const results = [{
  id: 1,
  name: '動作確認用の大会',
  date: '2026-11-02',
  category: '体操',
  result: '12.500点',
  impression: '次の目標を考えるための記録。',
}];

const categoryField = { key: 'category', label: '競技名', type: 'select' };
const dateField = { key: 'date', label: '日付', type: 'date' };
const impressionField = { key: 'impression', label: '感想', multiline: true, max: 500, optional: true };
const systems = [
  {
    key: 'techniques', title: '種目・技の図鑑', records: techniques, nextId: 2,
    listKeys: ['category', 'name'], nameKey: 'name',
    fields: [
      categoryField,
      { key: 'name', label: '種目・技名', max: 60 },
      { key: 'description', label: '説明', multiline: true, max: 500 },
      { key: 'features', label: '特徴', multiline: true, max: 300 },
    ],
  },
  {
    key: 'practices', title: '練習記録', records: practices, nextId: 2,
    listKeys: ['date', 'category', 'content'], nameKey: 'content',
    fields: [
      dateField,
      categoryField,
      { key: 'content', label: '練習内容', max: 200 },
      { key: 'count', label: '回数', type: 'number' },
      impressionField,
    ],
  },
  {
    key: 'results', title: '大会結果の記録', records: results, nextId: 2,
    listKeys: ['name', 'date', 'category'], nameKey: 'name',
    fields: [
      { key: 'name', label: '大会名', max: 100 },
      dateField,
      categoryField,
      { key: 'result', label: '得点・勝敗', max: 100 },
      impressionField,
    ],
  },
];

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use('/public', express.static(path.join(__dirname, 'public')));
app.use('/api', express.json());

function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function readFields(body, fields) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'JSONで入力内容を送信してください。' };
  }

  const values = {};
  for (const field of fields) {
    const raw = body[field.key];
    const value = typeof raw === 'string' ? raw.trim() : raw;

    if (field.type === 'select') {
      if (!categories.includes(value)) return { error: '競技名は体操か柔道を選んでください。' };
    } else if (field.type === 'date') {
      if (!isValidDate(value)) return { error: '実在する日付を入力してください。' };
    } else if (field.type === 'number') {
      if (!Number.isSafeInteger(value) || value < 1) return { error: '回数は1以上の整数を入力してください。' };
    } else {
      if (field.optional && raw === undefined) {
        values[field.key] = '';
        continue;
      }
      if (typeof value !== 'string' || (!field.optional && value.length === 0) || value.length > field.max) {
        return { error: `${field.label}は${field.optional ? 0 : 1}〜${field.max}文字で入力してください。` };
      }
    }

    values[field.key] = value;
  }
  return { values };
}

app.get('/report', (req, res) => {
  res.render('report/index', { systems });
});

for (const system of systems) {
  const pagePath = `/report/${system.key}`;
  const apiPath = `/api/${system.key}`;
  const { fields, records } = system;

  function renderPage(mode) {
    return (req, res) => res.render('report/page', {
      system, categories, mode, id: req.params.id || '', pagePath, apiPath,
    });
  }

  app.get(pagePath, renderPage('list'));
  app.get(`${pagePath}/new`, renderPage('new'));
  app.get(`${pagePath}/:id`, renderPage('detail'));
  app.get(`${pagePath}/:id/edit`, renderPage('edit'));
  app.get(`${pagePath}/:id/delete`, renderPage('delete'));

  app.get(apiPath, (req, res) => res.json(records));

  app.post(apiPath, (req, res) => {
    const { values, error } = readFields(req.body, fields);
    if (error) return res.status(400).json({ error });

    const record = { id: system.nextId, ...values };
    records.push(record);
    system.nextId += 1;
    res.status(201).json(record);
  });

  function findRecord(req, res, next) {
    const rawId = req.params.id;
    const id = Number(rawId);
    if (/\D/.test(rawId) || !Number.isSafeInteger(id) || id < 1) {
      return res.status(400).json({ error: 'IDは1以上の整数を指定してください。' });
    }
    const index = records.findIndex(record => record.id === id);
    if (index < 0) return res.status(404).json({ error: '指定されたデータが見つかりません。' });
    res.locals.recordIndex = index;
    next();
  }

  app.get(`${apiPath}/:id`, findRecord, (req, res) => {
    res.json(records[res.locals.recordIndex]);
  });

  app.put(`${apiPath}/:id`, findRecord, (req, res) => {
    const { values, error } = readFields(req.body, fields);
    if (error) return res.status(400).json({ error });

    const index = res.locals.recordIndex;
    const updated = { id: records[index].id, ...values };
    records[index] = updated;
    res.json(updated);
  });

  app.delete(`${apiPath}/:id`, findRecord, (req, res) => {
    const [deleted] = records.splice(res.locals.recordIndex, 1);
    res.json({ deletedId: deleted.id });
  });
}

app.use('/api', (error, req, res, next) => {
  if (error.status >= 400 && error.status < 500) {
    return res.status(400).json({ error: '送信したJSONの形式や大きさを確認してください。' });
  }
  next(error);
});

app.listen(8080, '127.0.0.1', () => {
  console.log('http://localhost:8080/report');
});
