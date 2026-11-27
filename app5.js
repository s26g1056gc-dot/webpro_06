'use strict';

const express = require("express");
const app = express();

app.set('view engine', 'ejs');
app.use("/public", express.static(__dirname + "/public"));

const station = [
  { id: 1, code: 'JE01', name: '東京駅' },
  { id: 2, code: 'JE07', name: '舞浜駅' },
  { id: 3, code: 'JE12', name: '新習志野駅' },
  { id: 4, code: 'JE13', name: '幕張豊砂駅' },
  { id: 5, code: 'JE14', name: '海浜幕張駅' },
  { id: 6, code: 'JE05', name: '新浦安駅' }
];

// 第9回資料のサンプルデータ。
const station2 = [
  { id: 1, code: 'JE01', name: '東京駅', change: '総武本線，中央線，etc', passengers: 403831, distance: 0 },
  { id: 2, code: 'JE02', name: '八丁堀駅', change: '日比谷線', passengers: 31071, distance: 1.2 },
  { id: 3, code: 'JE05', name: '新木場駅', change: '有楽町線，りんかい線', passengers: 67206, distance: 7.4 },
  { id: 4, code: 'JE07', name: '舞浜駅', change: '舞浜リゾートライン', passengers: 76156, distance: 12.7 },
  { id: 5, code: 'JE12', name: '新習志野駅', change: '', passengers: 11655, distance: 28.3 },
  { id: 6, code: 'JE17', name: '千葉みなと駅', change: '千葉都市モノレール', passengers: 16602, distance: 39.0 },
  { id: 7, code: 'JE18', name: '蘇我駅', change: '内房線，外房線', passengers: 31328, distance: 43.0 }
];

const usedStationIds = new Set(station2.map((row) => row.id));
const station2Form = express.urlencoded({ extended: false, limit: '4kb' });
const invalidStationMessage = 'ID、駅コード、駅名、乗降客数、東京駅からの距離を正しく入力してください。';

function getStationNumber(params) {
  if (!/^\d+$/.test(params.number)) return -1;
  const number = Number(params.number);
  return Number.isSafeInteger(number) && number < station2.length ? number : -1;
}

app.get('/keiyo2', (req, res) => {
  let keyword = '';
  if (typeof req.query.keyword === 'string') {
    keyword = req.query.keyword.trim();
  }
  res.render('keiyo2', { data: station2, keyword });
});

// 固定の /create は /:number より先に登録する。
app.get('/keiyo2/create', (req, res) => {
  res.sendFile(__dirname + '/public/keiyo2_add.html');
});

app.get('/keiyo2/:number', (req, res) => {
  const number = getStationNumber(req.params);
  if (number === -1) {
    return res.status(404).send('指定された駅はありません。');
  }
  res.render('keiyo2_detail', { data: station2[number], number });
});

app.get('/keiyo', (req, res) => {
  res.render('db2', { data: station });
});

app.get('/keiyo/simple', (req, res) => {
  res.render('db1', { data: station });
});

function readStation({ id, code, name }) {
  if (typeof id !== 'string' || !/^[1-9]\d*$/.test(id) ||
      !Number.isSafeInteger(Number(id)) ||
      typeof code !== 'string' || !code.trim() || code.trim().length > 20 ||
      typeof name !== 'string' || !name.trim() || name.trim().length > 60) {
    return null;
  }
  return { id: Number(id), code: code.trim(), name: name.trim() };
}

app.get('/keiyo_add', (req, res) => {
  const row = readStation(req.query);
  if (!row) {
    return res.status(400).send('正の整数のID、駅コード、駅名を入力してください。');
  }

  const next = req.query.next;
  if (next === 'confirm') {
    return res.render('keiyo_confirm', { row });
  }

  station.push(row);
  if (next === 'form') {
    return res.redirect('/public/keiyo_add.html');
  }
  if (next === 'success') {
    return res.redirect('/public/keiyo_success.html');
  }
  res.render('db2', { data: station });
});

app.post('/keiyo_add', express.urlencoded({ extended: false, limit: '2kb' }), (req, res) => {
  const row = readStation(req.body);
  if (!row) {
    return res.status(400).send('正の整数のID、駅コード、駅名を入力してください。');
  }
  station.push(row);
  res.redirect(303, '/public/keiyo_success.html');
});

function readStation2(input) {
  const base = readStation(input);
  const { change = '', passengers, distance } = input;
  if (!base ||
      typeof change !== 'string' || change.trim().length > 100 ||
      typeof passengers !== 'string' || !/^\d+$/.test(passengers) ||
      !Number.isSafeInteger(Number(passengers)) ||
      typeof distance !== 'string' || !/^\d+(\.\d+)?$/.test(distance) ||
      !Number.isFinite(Number(distance))) {
    return null;
  }
  return {
    ...base,
    change: change.trim(),
    passengers: Number(passengers),
    distance: Number(distance)
  };
}

app.get('/keiyo2_add', (req, res) => {
  res.redirect('/keiyo2/create');
});

app.post('/keiyo2', station2Form, (req, res) => {
  const row = readStation2(req.body ?? {});
  if (!row) {
    return res.status(400).send(invalidStationMessage);
  }
  if (usedStationIds.has(row.id)) {
    return res.status(409).send('使用済みのIDです。別のIDを入力してください。');
  }
  usedStationIds.add(row.id);
  station2.push(row);
  res.redirect(303, '/keiyo2');
});

app.get('/keiyo2/edit/:number', (req, res) => {
  const number = getStationNumber(req.params);
  if (number === -1) return res.status(404).send('指定された駅はありません。');
  res.render('keiyo2_edit', { data: station2[number], number, error: '' });
});

app.post('/keiyo2/update/:number', station2Form, (req, res) => {
  const number = getStationNumber(req.params);
  if (number === -1) return res.status(404).send('指定された駅はありません。');

  const values = req.body ?? {};
  const id = station2[number].id;
  if (values.expectedId !== String(id)) {
    return res.status(409).send('駅一覧が更新されました。一覧から対象の駅を開き直してください。');
  }
  const row = readStation2({ ...values, id: String(id) });
  if (!row) {
    return res.status(400).render('keiyo2_edit', {
      data: station2[number], number, error: invalidStationMessage
    });
  }
  station2[number] = row;
  res.redirect(303, '/keiyo2/' + number);
});

app.get('/keiyo2/delete/:number', (req, res) => {
  const number = getStationNumber(req.params);
  if (number === -1) return res.status(404).send('指定された駅はありません。');
  res.render('keiyo2_delete', { data: station2[number], number });
});

app.post('/keiyo2/delete/:number', station2Form, (req, res) => {
  const number = getStationNumber(req.params);
  if (number === -1) return res.status(404).send('指定された駅はありません。');

  // 削除で配列の位置がずれたとき、確認画面とは別の駅を消さない。
  if (req.body?.expectedId !== String(station2[number].id)) {
    return res.status(409).send('駅一覧が更新されました。一覧から対象の駅を開き直してください。');
  }
  station2.splice(number, 1);
  res.redirect(303, '/keiyo2');
});

app.get('/form-example', (req, res) => {
  const labels = {
    text: 'テキスト',
    number: '数字',
    radio: 'ラジオボタン',
    test1: 'チェック1',
    test2: 'チェック2',
    range: '範囲',
    date: '年月日',
    month: '年月'
  };
  const fields = Object.entries(labels).map(([name, label]) => {
    const value = req.query[name];
    return { label, value: typeof value === 'string' ? value.slice(0, 100) : '' };
  });
  res.render('form-example', { fields });
});

const sports = [
  { category: '体操', name: 'ゆか' },
  { category: '体操', name: '鉄棒' },
  { category: '柔道', name: '背負投' },
  { category: '柔道', name: '大外刈' }
];

app.get('/sports', (req, res) => {
  res.render('sports', { data: sports });
});

app.get('/sports_add', (req, res) => {
  const { category, name } = req.query;
  if ((category !== '体操' && category !== '柔道') ||
      typeof name !== 'string' || !name.trim() || name.trim().length > 60) {
    return res.status(400).send('競技を選び、種目・技の名前を1〜60文字で入力してください。');
  }

  sports.push({ category, name: name.trim() });
  res.redirect('/sports');
});

app.get("/hello1", (req, res) => {
  const message1 = "Hello world";
  const message2 = "Bon jour";
  res.render('show', { greet1:message1, greet2:message2});
});

app.get("/hello2", (req, res) => {
  res.render('show', { greet1:"Hello world", greet2:"Bon jour"});
});

app.get("/icon", (req, res) => {
  res.render('icon', { filename:"./public/Apple_logo_black.svg", alt:"Apple Logo"});
});

app.get("/omikuji1", (req, res) => {
  const num = Math.floor( Math.random() * 6 + 1 );
  let luck = '';
  if( num==1 ) luck = '大吉';
  else if( num==2 ) luck = '中吉';

  res.send( '今日の運勢は' + luck + 'です' );
});

app.get("/omikuji2", (req, res) => {
  const num = Math.floor( Math.random() * 6 + 1 );
  let luck = '';
  if( num==1 ) luck = '大吉';
  else if( num==2 ) luck = '中吉';

  res.render( 'omikuji2', {result:luck} );
});

app.get("/janken", (req, res) => {
  let hand = req.query.hand;
  let win = Number( req.query.win );
  let total = Number( req.query.total );
  console.log( {hand, win, total});
  const num = Math.floor( Math.random() * 3 + 1 );
  let cpu = '';
  let judgement = '';
  if( num==1 ) cpu = 'グー';
  else if( num==2 ) cpu = 'チョキ';
  else cpu = 'パー';
  // ここに勝敗の判定を入れる
  // 以下の数行は人間の勝ちの場合の処理なので，
  // 判定に沿ってあいこと負けの処理を追加する
  judgement = '勝ち';
  win += 1;
  total += 1;
  const display = {
    your: hand,
    cpu: cpu,
    judgement: judgement,
    win: win,
    total: total
  }
  res.render( 'janken', display );
});

app.get("/janken2", (req, res) => {
  const hand = req.query.hand;
  let win = Number(req.query.win);
  let total = Number(req.query.total);

  if (hand !== 'グー' && hand !== 'チョキ' && hand !== 'パー') {
    return res.status(400).send('グー・チョキ・パーから選んでください。');
  }
  if (!Number.isSafeInteger(win) || !Number.isSafeInteger(total) ||
      win < 0 || total < win || total >= Number.MAX_SAFE_INTEGER) {
    return res.status(400).send('試合数が正しくありません。最初の画面から始めてください。');
  }

  const num = Math.floor(Math.random() * 3 + 1);
  let cpu = '';
  if (num == 1) cpu = 'グー';
  else if (num == 2) cpu = 'チョキ';
  else cpu = 'パー';

  let judgement = '';
  if (hand == cpu) {
    judgement = 'あいこ';
  } else if ((hand == 'グー' && cpu == 'チョキ') ||
             (hand == 'チョキ' && cpu == 'パー') ||
             (hand == 'パー' && cpu == 'グー')) {
    judgement = '勝ち';
    win += 1;
  } else {
    judgement = '負け';
  }
  total += 1;

  res.render('janken2', { your: hand, cpu, judgement, win, total });
});

app.listen(8080, () => console.log("Example app listening on port 8080!"));
