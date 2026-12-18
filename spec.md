# 開発者向け仕様書

第11回で作成した仮仕様書をもとに、実装に合わせて整理した開発者向け仕様書である。体操と柔道に関する3つのアプリ（「種目・技の図鑑」「練習記録」「大会結果の記録」）のデータ構造、画面遷移、REST API をまとめる。

利用者向け・管理者向けを含む3部構成の全体仕様書は [report.md](report.md)、作業の進捗は [tasks.md](tasks.md) を参照する。

| アプリケーション | 概要 | 扱う項目 |
|---|---|---|
| 種目・技の図鑑 | 種目や技を一覧から選び、説明や特徴を見る | ID、競技名、種目・技名、説明、特徴 |
| 練習記録 | 日付ごとに練習内容や回数を記録する | ID、日付、競技名、練習内容、回数、感想 |
| 大会結果の記録 | 大会ごとの得点や勝敗を記録し、後から見返す | ID、大会名、日付、競技名、得点・勝敗、感想 |

## 1. 共通の構成

3つのアプリを 1 つの Express サーバー（[report-app.js](report-app.js)）で動かす。画面を返す URL（`/report/...`）と JSON でデータを操作する API の URL（`/api/...`）を分け、一覧・詳細の取得から追加・変更・削除まですべてブラウザ側 JS（[public/report.js](public/report.js)）が API を呼ぶ構成にしている。

```mermaid
flowchart LR
    B["ブラウザ画面 (EJS + report.js)"] -->|"HTTPリクエスト"| A["Expressサーバー (report-app.js)"]
    A -->|"参照・追加・変更・削除"| V["メモリ上の配列"]
    V --> A
    A -->|"JSONレスポンス"| B
```

関連ファイルの役割は次のとおりである。

| パス | 役割 |
|---|---|
| `report-app.js` | 3つのデータ配列、画面ルート、REST API、入力検証、サーバー起動 |
| `views/report/` | 共通ヘッダ、メニュー画面、一覧・詳細・追加・変更・削除確認の EJS テンプレート |
| `public/report.css` | 画面全体のレイアウト、ボタンの色分け、競技名ラベル、レスポンシブ対応の CSS |
| `public/report.js` | API 通信、一覧の絞り込み・検索・並び替え、詳細描画、フォーム送信、文字数表示、通知表示 |
| `report.md` | 利用者向け・管理者向け・開発者向けの仕様書 |
| `spec.md` | 本ファイル（開発者向け仕様書） |
| `tasks.md` | 作業のタスクリスト |

新規作成した JavaScript ファイル（`report-app.js`、`public/report.js`）の先頭には `'use strict';` を記述している。

### ID と入力チェックの共通方針

- 各システムで 1 件のデータをオブジェクトにして専用配列へ保存する。`category`（競技名）は「体操」「柔道」に限定する。
- ID はアプリごとに 1 から始まる正の整数とし、サーバー側の `nextId` で発行する。削除しても残ったデータの ID は変えず、発行済みの ID も再利用しない。
- URL の `:id` には配列の添字ではなく `id` を指定する。
- 文字数上限や日付チェックは、空欄や長文による表示崩れを防ぐため各スキーマの条件で検証する。

## 2. 種目・技の図鑑

### 画面構成

一覧に ID・競技名・種目・技名を並べ、競技名絞り込み・キーワード検索・並び替え（登録順／新しい順／名前順）と件数表示を行う。名前のリンクから説明・特徴を含む詳細画面を開く。追加・変更画面では競技名、種目・技名、説明、特徴を入力し、文字数カウントを表示する。削除確認画面では確認枠内に対象を表示し、実行または取り消しを選ぶ。初期データは 4 件用意している。

### ページ遷移

```mermaid
stateDiagram-v2
    state "メニュー" as Menu
    state "一覧表示" as List
    state "詳細表示" as Detail
    state "追加画面" as Add
    state "編集画面" as Edit
    state "削除確認" as ConfirmDelete

    [*] --> Menu
    Menu --> List
    List --> Menu: メニューに戻る
    List --> Detail: 種目・技名を選ぶ
    List --> Add: 追加する
    Add --> Detail: 登録成功
    Add --> List: 取り消す
    Detail --> List: 一覧に戻る
    Detail --> Edit: 変更する
    Edit --> Detail: 保存成功
    Edit --> Detail: 取り消す
    Detail --> ConfirmDelete: 削除する
    ConfirmDelete --> List: 削除成功
    ConfirmDelete --> Detail: 取り消す
```

### スキーマと初期データ例

| 日本語名 | キー | 型 | 条件 |
|---|---|---|---|
| ID | `id` | 数値 | サーバーが発行する1以上の整数（変更不可） |
| 競技名 | `category` | 文字列 | 必須。「体操」または「柔道」 |
| 種目・技名 | `name` | 文字列 | 必須。前後空白を除いて 1〜60 文字 |
| 説明 | `description` | 文字列 | 必須。前後空白を除いて 1〜500 文字 |
| 特徴 | `features` | 文字列 | 必須。前後空白を除いて 1〜300 文字 |

```json
{
  "id": 1,
  "category": "体操",
  "name": "ゆか",
  "description": "床の上で演技を行う体操の種目。",
  "features": "演技の流れや着地を確認する。"
}
```

### 使用するリソース

画面は `/report/techniques`、REST API は `/api/techniques` と `/api/techniques/:id` を使う。追加・変更ではスキーマから `id` を除いた項目を JSON で送信する。

## 3. 練習記録

### 画面構成

一覧には ID・日付・競技名・練習内容を表示し、競技名絞り込み・キーワード検索・並び替え（登録順／日付が新しい順／日付が古い順）と件数表示を行う。練習内容のリンクから回数と感想を確認する。追加画面では日付の初期値を当日に設定し、日付と競技名を横並びで配置する。回数は 1 以上の整数とし、感想は空欄でも登録できる（未記入時は詳細画面で「未記入」と表示する）。初期データは 3 件用意している。

| 画面 | 表示・入力する項目 |
|---|---|
| 一覧 | ID、日付、競技名、練習内容（詳細リンク） |
| 詳細 | ID、日付、競技名、練習内容、回数、感想 |
| 追加・変更 | 日付、競技名、練習内容、回数、感想（任意） |
| 削除確認 | ID、日付、競技名、練習内容、削除実行／取り消し |

### ページ遷移

```mermaid
stateDiagram-v2
    state "メニュー" as Menu
    state "一覧表示" as List
    state "詳細表示" as Detail
    state "追加画面" as Add
    state "編集画面" as Edit
    state "削除確認" as ConfirmDelete

    [*] --> Menu
    Menu --> List
    List --> Menu: メニューに戻る
    List --> Detail: 練習内容を選ぶ
    List --> Add: 追加する
    Add --> Detail: 登録成功
    Add --> List: 取り消す
    Detail --> List: 一覧に戻る
    Detail --> Edit: 変更する
    Edit --> Detail: 保存成功
    Edit --> Detail: 取り消す
    Detail --> ConfirmDelete: 削除する
    ConfirmDelete --> List: 削除成功
    ConfirmDelete --> Detail: 取り消す
```

### スキーマと初期データ例

| 日本語名 | キー | 型 | 条件 |
|---|---|---|---|
| ID | `id` | 数値 | サーバーが発行する1以上の整数（変更不可） |
| 日付 | `date` | 文字列 | 必須。`YYYY-MM-DD` 形式の実在する日付 |
| 競技名 | `category` | 文字列 | 必須。「体操」または「柔道」 |
| 練習内容 | `content` | 文字列 | 必須。前後空白を除いて 1〜200 文字 |
| 回数 | `count` | 数値 | 必須。1以上の整数 |
| 感想 | `impression` | 文字列 | 任意。500 文字以内（未記入は空文字列 `""`） |

```json
{
  "id": 1,
  "date": "2026-11-01",
  "category": "柔道",
  "content": "授業で習った動きの復習",
  "count": 10,
  "impression": "次回も同じ内容を確認したい。"
}
```

### 使用するリソース

画面は `/report/practices`、REST API は `/api/practices` と `/api/practices/:id` を使う。追加・変更ではスキーマから `id` を除いた項目を JSON で送信する。

## 4. 大会結果の記録

### 画面構成

一覧には ID・大会名・日付・競技名を表示し、練習記録と同様に競技名絞り込み・キーワード検索・日付順並び替えに対応する。大会名のリンクから得点・勝敗と感想を確認する。追加画面では日付の初期値を当日に設定する。体操の得点（「12.500点」など）と柔道の勝敗（「2勝1敗」など）を同じ欄で扱えるように `result` は文字列にしている。感想が空欄の場合は詳細画面に「未記入」と表示する。初期データは 3 件用意している。

| 画面 | 表示・入力する項目 |
|---|---|
| 一覧 | ID、大会名、日付、競技名（詳細リンク） |
| 詳細 | ID、大会名、日付、競技名、得点・勝敗、感想 |
| 追加・変更 | 大会名、日付、競技名、得点・勝敗、感想（任意） |
| 削除確認 | ID、大会名、日付、競技名、削除実行／取り消し |

### ページ遷移

```mermaid
stateDiagram-v2
    state "メニュー" as Menu
    state "一覧表示" as List
    state "詳細表示" as Detail
    state "追加画面" as Add
    state "編集画面" as Edit
    state "削除確認" as ConfirmDelete

    [*] --> Menu
    Menu --> List
    List --> Menu: メニューに戻る
    List --> Detail: 大会名を選ぶ
    List --> Add: 追加する
    Add --> Detail: 登録成功
    Add --> List: 取り消す
    Detail --> List: 一覧に戻る
    Detail --> Edit: 変更する
    Edit --> Detail: 保存成功
    Edit --> Detail: 取り消す
    Detail --> ConfirmDelete: 削除する
    ConfirmDelete --> List: 削除成功
    ConfirmDelete --> Detail: 取り消す
```

### スキーマと初期データ例

| 日本語名 | キー | 型 | 条件 |
|---|---|---|---|
| ID | `id` | 数値 | サーバーが発行する1以上の整数（変更不可） |
| 大会名 | `name` | 文字列 | 必須。前後空白を除いて 1〜100 文字 |
| 日付 | `date` | 文字列 | 必須。`YYYY-MM-DD` 形式の実在する日付 |
| 競技名 | `category` | 文字列 | 必須。「体操」または「柔道」 |
| 得点・勝敗 | `result` | 文字列 | 必須。前後空白を除いて 1〜100 文字 |
| 感想 | `impression` | 文字列 | 任意。500 文字以内（未記入は空文字列 `""`） |

```json
{
  "id": 1,
  "name": "秋季記録会",
  "date": "2026-11-02",
  "category": "体操",
  "result": "12.500点",
  "impression": "着地で一歩動いたが大きなミスなく通せた。"
}
```

### 使用するリソース

画面は `/report/results`、REST API は `/api/results` と `/api/results/:id` を使う。追加・変更ではスキーマから `id` を除いた項目を JSON で送信する。

## 5. 画面 URL と REST API

### 画面を開く URL（すべて GET）

開始画面は `GET /report`。いずれも画面取得専用で、アクセスしただけではデータを変更しない。

| 画面 | 種目・技の図鑑 | 練習記録 | 大会結果の記録 |
|---|---|---|---|
| 一覧 | `/report/techniques` | `/report/practices` | `/report/results` |
| 追加 | `/report/techniques/new` | `/report/practices/new` | `/report/results/new` |
| 詳細 | `/report/techniques/:id` | `/report/practices/:id` | `/report/results/:id` |
| 変更 | `/report/techniques/:id/edit` | `/report/practices/:id/edit` | `/report/results/:id/edit` |
| 削除確認 | `/report/techniques/:id/delete` | `/report/practices/:id/delete` | `/report/results/:id/delete` |

### REST API 一覧とリソースごとの処理

表の `{resource}` には `techniques`、`practices`、`results` のいずれかが入る。

| 操作 | メソッドとパス | サーバー側の処理 | 成功時の応答 | 操作後の画面 |
|---|---|---|---|---|
| 一覧 | `GET /api/{resource}` | 対象システムの配列を返す | `200` / 配列（0件は `[]`） | 登録順に表を表示（ブラウザ側で絞り込み・検索・並び替え可）。0件／一致なし時は案内文を表示 |
| 詳細 | `GET /api/{resource}/:id` | ID に一致する 1 件を取得する | `200` / 該当オブジェクト | 対象データの全項目を表示 |
| 追加 | `POST /api/{resource}` | 入力を検証し、新IDを付けて配列に追加する | `201` / 登録後のオブジェクト | 発行されたIDの詳細画面へ移動 |
| 変更 | `PUT /api/{resource}/:id` | ID に一致する 1 件を検証後に置き換える | `200` / 更新後のオブジェクト | 同じIDの詳細画面へ戻る |
| 削除 | `DELETE /api/{resource}/:id` | 確認後、ID に一致する 1 件を取り除く | `200` / `{"deletedId": 対象ID}` | 一覧画面へ戻る（取り消す場合は詳細へ戻る） |

POST と PUT の本文は `Content-Type: application/json` の JSON とし、PUT でも ID 以外の全項目を送る。入力値・ID・JSON 形式の誤りは `400`、該当データなしは `404` とし、`{"error": "..."}` の形式で理由を返す。

## 6. 授業で扱っていない技術と採用理由

配布コード（[app8.js](app8.js)、[public/rest.js](public/rest.js)）にある `fetch()` や `res.json()` を基本としつつ、3つのアプリを共通処理で実装するために以下を採用した。

| 技術 | 概要 | 採用した理由 |
|---|---|---|
| `FormData` / `Object.fromEntries()` | フォーム内の入力欄を `name` と値の組として取得し、オブジェクトへまとめる | 3アプリで入力項目数・項目名が違うため、アプリ別に1つずつ取得するより共通化しやすいから |
| JSON 形式の送信と `express.json()` | `JSON.stringify()` で送り、`express.json()` で `req.body` に解析する | 練習記録の `count` を数値型のまま受け取り、文字列項目と区別して検証するため |
| `valueAsNumber` | `<input type="number">` の値を数値として取り出す | `FormData` 経由だと回数も文字列になるため、送信前に数値へ揃えるため（[public/report.js](public/report.js)） |
| `async` / `await` | 非同期処理の結果を順に待てる構文 | 成功時の遷移と失敗時のエラー表示を `try / catch` で簡潔に書けるから |
| `findIndex()` と `res.locals` | 条件に合う配列位置の検索と、ミドルウェア間での値共有 | 削除後に配列位置がずれても URL の ID から対象を特定し、後続処理で共通利用するため（[report-app.js](report-app.js)） |
| `trim()` / `Number.isSafeInteger()` | 文字列の前後空白の除去と、正しい整数値かの判定 | 空白だけの入力や小数・`NaN`・極端に大きい数をエラーとして弾くため |
| `filter()` / `sort()` | 配列の抽出・並び替えメソッド | 既存 API を変えずにブラウザ側で絞り込み・キーワード検索・並び替えを実現するため |
| `sessionStorage` | タブ内で一時的に値を保持する仕組み | 登録・変更・削除後の遷移先で完了メッセージを 1 回だけ表示するため |

## 7. 動作確認した内容

- 3アプリすべてで、上部ナビゲーションでの切り替え、一覧・詳細・追加・変更・削除・「取り消す」、完了メッセージ表示が正しく動作することを確認した。
- 一覧の競技名絞り込み・キーワード検索・並び替え・件数表示と、追加画面の日付初期値・文字数カウントが正しく動作することを確認した。
- アプリ間でデータが干渉しないこと、削除済み ID が再利用されないこと、再起動時に初期データへ戻ることを確認した。
- 空白のみの入力、選択肢以外の競技名、0・負数・小数の回数、存在しない日付で `400`、存在しない ID で `404` が返ることを確認した。
- PC幅・スマホ幅の両方でヘッダーや一覧表の見出しが折り返さず、サーバー停止中の送信時にも日本語のエラーメッセージが出て入力内容が残ることを確認した。

## 8. 参考資料

- 第11回「ドキュメント」の配布資料（`example.md`、`page_sequence.md`）
- [Express ルーティング](https://expressjs.com/en/guide/routing/)
- [MDN HTTP リクエストメソッド](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Methods)
- [MDN Strict mode](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Strict_mode)
