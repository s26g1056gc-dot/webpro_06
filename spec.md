# 開発者向け仕様書

第11回の仮仕様書をもとにした実装仕様。体操と柔道に関する次の3システムのデータ、画面、REST APIを示す。

| アプリケーション | 目的 | 扱う項目 |
|---|---|---|
| 種目・技の図鑑 | 一覧から種目や技を選び、説明や特徴を見る | ID、競技名、種目・技名、説明、特徴 |
| 練習記録 | 練習した内容を日付ごとに記録し、振り返る | ID、日付、競技名、練習内容、回数、感想 |
| 大会結果の記録 | 大会ごとの得点や勝敗を一覧・詳細で見る | ID、大会名、日付、競技名、得点・勝敗、感想 |

利用・管理の手順と仕様の全体像は [3部構成の仕様書](report.md)、作業状況は [タスクリスト](tasks.md) を参照する。

## 1. 共通の構成

3つのアプリケーションを1つのExpressサーバーで動かす。画面を開くURLと、データを操作するAPIのURLを分ける。

画面側はHTMLの表、リンク、フォームを使う。EJSで画面の土台を返し、ブラウザのJavaScriptからAPIへ要求を送る。データの一覧・詳細の読み取りもGET API経由で行い、追加・変更・削除もそれぞれのAPIを呼ぶ構成にする。

```mermaid
flowchart LR
    B["ブラウザの画面"] -->|"HTTPリクエスト"| A["ExpressのAPI"]
    A -->|"参照・追加・変更・削除"| V["変数内の配列"]
    V --> A
    A -->|"JSONのレスポンス"| B
```

ファイルの役割は次のとおりとする。

| ファイル・ディレクトリ | 役割 |
|---|---|
| `report-app.js` | 3つの配列、画面のルート、APIの処理、サーバーの起動 |
| `views/report/` | メニュー、一覧、詳細、入力、削除確認のEJS |
| `public/report.js` | APIとの通信、フォームの送信、取得した値の表示 |
| `report.md` | 利用者向け・管理者向け・開発者向けの仕様書 |
| `spec.md` | この開発者向け仕様書 |
| `tasks.md` | レポート完成までのタスクリスト |

新しく作るJavaScriptファイルの先頭には、資料の指定に従って`'use strict';`を記述する。

各システムの一覧・詳細・追加・変更・削除確認の画面は、URLのリソース名だけを変え、同じ順序で操作できるようにする。たとえば図鑑の詳細は `/report/techniques/1`、練習記録の詳細は `/report/practices/1` となる。

画面を開く処理はGETとする。削除確認画面を開いた時点では、対象と選択肢を表示する。利用者がそこで削除を実行したときにDELETE APIを呼ぶ。追加・変更の入力に問題がある場合は入力画面にとどまり、削除に失敗した場合は確認画面に理由を表示する。

### データの保存とID

1件のデータをオブジェクトにし、それを配列に保存する。`category`を競技名の項目名とし、値は「体操」「柔道」に限定する。

IDはアプリケーションごとに1から始まる正の整数とする。サーバー側で次のIDを管理し、新規登録の成功時に発行する。削除しても残ったデータのIDを変更せず、発行済みのIDも再利用しない。同じアプリケーション内でIDが重複しないようにする。

配列の位置とIDは区別する。詳細・変更・削除では、配列の何番目かをURLに入れるのではなく、IDが一致するデータを探す。

以下の文字数や入力条件は、このシステムの設計として定めたものである。授業資料から指定された数値ではない。

## 2. 種目・技の図鑑

### 画面の仕様

一覧にID・競技名・種目や技の名前を載せる。名前のリンクから、説明と特徴を含む詳細を開く。追加・変更画面では、競技名、種目・技名、説明、特徴を入力する。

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
    Add --> List: 取り消し
    Detail --> List: 一覧に戻る
    Detail --> Edit: 変更する
    Edit --> Detail: 保存成功
    Edit --> Detail: 取り消し
    Detail --> ConfirmDelete: 削除する
    ConfirmDelete --> List: 削除成功
    ConfirmDelete --> Detail: 取り消し
```

### スキーマ

| 日本語の項目 | 項目名 | 型 | 条件・意味 |
|---|---|---|---|
| ID | `id` | 数値 | サーバーが発行する正の整数。変更不可 |
| 競技名 | `category` | 文字列 | 「体操」または「柔道」 |
| 種目・技名 | `name` | 文字列 | 必須。前後の空白を除いて1〜60文字 |
| 説明 | `description` | 文字列 | 必須。前後の空白を除いて1〜500文字 |
| 特徴 | `features` | 文字列 | 必須。前後の空白を除いて1〜300文字 |

次は、保存する形を示すサンプルデータである。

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

画面は `/report/techniques` を基点とする。REST APIは、データ全体を扱う `/api/techniques` と、1件を扱う `/api/techniques/:id` を使う。追加と変更では、このシステムのスキーマからIDを除いた項目を送信する。

## 3. 練習記録

### 画面の仕様

一覧にはID、日付、競技名、練習内容を表示する。練習内容のリンクを押すと、回数と感想も確認できる。

登録するときは、練習した日付、競技名、練習内容、回数、感想を入力する。回数は1以上の整数とし、感想は空欄でも登録できる。内容を間違えた場合は、詳細画面から変更または削除する。

| 画面 | 表示・入力する内容 |
|---|---|
| 一覧 | ID、日付、競技名、練習内容、詳細へのリンク |
| 詳細 | ID、日付、競技名、練習内容、回数、感想 |
| 追加・変更 | 日付、競技名、練習内容、回数、感想 |
| 削除確認 | ID、日付、競技名、練習内容、削除の実行と取り消し |

感想が空欄の場合は、詳細画面に「未記入」と表示する。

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
    Add --> List: 取り消し
    Detail --> List: 一覧に戻る
    Detail --> Edit: 変更する
    Edit --> Detail: 保存成功
    Edit --> Detail: 取り消し
    Detail --> ConfirmDelete: 削除する
    ConfirmDelete --> List: 削除成功
    ConfirmDelete --> Detail: 取り消し
```

### スキーマ

| 日本語の項目 | 項目名 | 型 | 条件・意味 |
|---|---|---|---|
| ID | `id` | 数値 | サーバーが発行する正の整数。変更不可 |
| 日付 | `date` | 文字列 | 必須。`YYYY-MM-DD`形式の実在する日付 |
| 競技名 | `category` | 文字列 | 「体操」または「柔道」 |
| 練習内容 | `content` | 文字列 | 必須。前後の空白を除いて1〜200文字 |
| 回数 | `count` | 数値 | 必須。1以上の安全に扱える整数 |
| 感想 | `impression` | 文字列 | 任意。500文字以内。未記入は空文字列 |

次は表示・実装の確認に使う架空の記録であり、実際の練習実績ではない。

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

画面は `/report/practices` を基点とする。REST APIは、データ全体を扱う `/api/practices` と、1件を扱う `/api/practices/:id` を使う。追加と変更では、このシステムのスキーマからIDを除いた項目を送信する。

## 4. 大会結果の記録

### 画面の仕様

一覧にはID、大会名、日付、競技名を表示する。大会名のリンクを押すと、得点・勝敗と感想を確認できる。

得点・勝敗は、体操の得点と柔道の勝敗を同じ入力欄で扱えるよう、文字列で記録する。たとえば「12.500点」「1勝1敗」のように入力する。点数の集計や勝敗の自動判定は行わず、入力した結果を保存・表示する。

| 画面 | 表示・入力する内容 |
|---|---|
| 一覧 | ID、大会名、日付、競技名、詳細へのリンク |
| 詳細 | ID、大会名、日付、競技名、得点・勝敗、感想 |
| 追加・変更 | 大会名、日付、競技名、得点・勝敗、感想 |
| 削除確認 | ID、大会名、日付、競技名、削除の実行と取り消し |

感想が空欄の場合は、詳細画面に「未記入」と表示する。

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
    Add --> List: 取り消し
    Detail --> List: 一覧に戻る
    Detail --> Edit: 変更する
    Edit --> Detail: 保存成功
    Edit --> Detail: 取り消し
    Detail --> ConfirmDelete: 削除する
    ConfirmDelete --> List: 削除成功
    ConfirmDelete --> Detail: 取り消し
```

### スキーマ

| 日本語の項目 | 項目名 | 型 | 条件・意味 |
|---|---|---|---|
| ID | `id` | 数値 | サーバーが発行する正の整数。変更不可 |
| 大会名 | `name` | 文字列 | 必須。前後の空白を除いて1〜100文字 |
| 日付 | `date` | 文字列 | 必須。`YYYY-MM-DD`形式の実在する日付 |
| 競技名 | `category` | 文字列 | 「体操」または「柔道」 |
| 得点・勝敗 | `result` | 文字列 | 必須。前後の空白を除いて1〜100文字 |
| 感想 | `impression` | 文字列 | 任意。500文字以内。未記入は空文字列 |

次も、実際の大会結果ではなく、保存する形を示す架空の記録である。

```json
{
  "id": 1,
  "name": "動作確認用の大会",
  "date": "2026-11-02",
  "category": "体操",
  "result": "12.500点",
  "impression": "次の目標を考えるための記録。"
}
```

### 使用するリソース

画面は `/report/results` を基点とする。REST APIは、データ全体を扱う `/api/results` と、1件を扱う `/api/results/:id` を使う。追加と変更では、このシステムのスキーマからIDを除いた項目を送信する。

## 5. HTTPメソッドと画面URL

開始画面は`GET /report`とする。各アプリケーションの画面は、次のURLに対応させる設計とする。

| 画面 | 種目・技の図鑑 | 練習記録 | 大会結果の記録 |
|---|---|---|---|
| 一覧 | `/report/techniques` | `/report/practices` | `/report/results` |
| 追加 | `/report/techniques/new` | `/report/practices/new` | `/report/results/new` |
| 詳細 | `/report/techniques/:id` | `/report/practices/:id` | `/report/results/:id` |
| 変更 | `/report/techniques/:id/edit` | `/report/practices/:id/edit` | `/report/results/:id/edit` |
| 削除確認 | `/report/techniques/:id/delete` | `/report/practices/:id/delete` | `/report/results/:id/delete` |

これらはすべて画面を取得するGETであり、開いただけでデータを変更・削除しない。`:id`は実際のIDに置き換える。たとえばIDが1の図鑑データの詳細画面は`/report/techniques/1`となる。

## 6. REST API

アプリケーションごとに別のAPIを用意する。

| 操作 | HTTPメソッド | 種目・技の図鑑 | 練習記録 | 大会結果の記録 |
|---|---|---|---|---|
| 一覧 | GET | `/api/techniques` | `/api/practices` | `/api/results` |
| 詳細 | GET | `/api/techniques/:id` | `/api/practices/:id` | `/api/results/:id` |
| 追加 | POST | `/api/techniques` | `/api/practices` | `/api/results` |
| 変更 | PUT | `/api/techniques/:id` | `/api/practices/:id` | `/api/results/:id` |
| 削除 | DELETE | `/api/techniques/:id` | `/api/practices/:id` | `/api/results/:id` |

読み取り・追加・変更・削除をHTTPメソッドで区別する。Expressでは`app.get()`、`app.post()`、`app.put()`、`app.delete()`に対応する処理を記述する。[Expressのルーティング](https://expressjs.com/en/guide/routing/)、[MDNのHTTPメソッドの説明](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Methods)

POSTとPUTの本文はJSONとし、`Content-Type: application/json`を指定する。サーバーは`express.json()`で解析して`req.body`から読み取る。PUTでは、ID以外の全項目を送信する。任意の感想も、未記入なら空文字列で送る。URLのIDは`req.params.id`から読み取り、数値と有効な範囲を確認する。

成功時の応答は次の形にする。

| 操作 | ステータス | JSONの内容 |
|---|---|---|
| 一覧 | 200 | データの配列。0件の場合は空配列 |
| 詳細 | 200 | 該当する1件のオブジェクト |
| 追加 | 201 | 発行したIDを含む、登録後のオブジェクト |
| 変更 | 200 | IDを維持した、変更後のオブジェクト |
| 削除 | 200 | 削除したID。例：`{"deletedId":1}` |

入力値・ID・JSONの形式に問題がある場合は400、形式が正しいIDでも対象が存在しない場合は404を返す。エラー本文は`{"error":"指定されたデータが見つかりません。"}`のような形にそろえ、画面に理由を表示する。

第10回の京葉線の例では、HTMLフォームからPOSTで更新する。今回の3つのアプリでは、3つに共通のルールとして、変更はPUT、削除はDELETEを使う。画面からは `fetch()` で送信し、対象のIDはURLで指定する。

### リソースごとの処理と操作後の画面

表の `{resource}` には `techniques`、`practices`、`results` のいずれかが入る。

| 操作 | API | サーバーの処理 | 画面 |
|---|---|---|---|
| 一覧 | `GET /api/{resource}` | 選んだシステムの配列を取得する | 一覧にデータを表示する |
| 詳細 | `GET /api/{resource}/:id` | IDに一致する1件を取得する | 選んだデータの項目を表示する |
| 追加 | `POST /api/{resource}` | 入力を確認し、IDを発行して配列に追加する | 成功時は追加したデータの詳細を開く |
| 変更 | `PUT /api/{resource}/:id` | IDに一致する1件の項目を入れ替える | 成功時は変更後の詳細を開く |
| 削除 | `DELETE /api/{resource}/:id` | 確認後、IDに一致する1件を取り除く | 成功時は一覧に戻る。取り消しは詳細へ戻る |

追加では、ブラウザから受け取った値を確認し、1件のオブジェクトにまとめて対象の配列に追加する。入力に問題があれば、配列や次のIDを変更せずにエラーを返す。

変更では、URLのIDが一致するデータを探し、入力をすべて確認してから項目を置き換える。既存のIDを維持し、1件の更新でほかのデータを変えない。

削除では、IDが一致するデータだけを配列から取り除く。表示中の行番号や配列の位置をIDの代わりに使わない。

一覧は登録した順に表示する。0件の場合は「登録されているデータはありません」と表示し、追加画面へのリンクを用意する。

## 7. 採用する技術と理由

配列、オブジェクト、繰り返し、フォーム、Express、EJSを使う。第10回で扱ったCRUDに沿って、一覧・詳細・追加・変更・削除の役割を分ける。

**配布コードにある技術**

| 技術 | このシステムでの使い方 |
|---|---|
| REST APIとHTTPメソッド | URLで対象を表し、GETで一覧・詳細、POSTで追加、PUTで変更、DELETEで削除を行う |
| `fetch()` | ブラウザからメソッドを指定してAPIを呼ぶ。応答の成否を確認してから画面を移動する |
| `res.json()` | サーバーから一覧・詳細・変更結果などをJSONで返す |

配布の `rest.js` には `fetch()` でGET・POST・PUT・DELETEを送る例がある。配布の `app8.js` にあるPUT・DELETEの処理は確認用のJSONを返す。今回のアプリでは、URLのIDから配列内の対象を探し、PUTで内容を置き換え、DELETEでその1件を取り除く。[配布のブラウザ側コード](public/rest.js)・[配布のサーバー側コード](app8.js)

**配布例から追加する技術と理由**

配布例では `Content-Type` に `application/x-www-form-urlencoded` を指定し、サーバーに `express.urlencoded()` を設定している。この設計のPOSTとPUTでは、リクエスト本文をJSONで送る。

| 技術 | 概要 | 採用理由 |
|---|---|---|
| JSON形式のリクエスト本文 | 練習回数を数値に変換するなど、項目ごとに型をそろえてから `JSON.stringify()` で文字列にして送る | 練習回数などの数値と説明などの文字列を型ごとに区別しながら、3システムで共通の形式を使えるため |
| `express.json()` | `Content-Type: application/json` の本文を解析するExpressの処理 | 追加・変更の入力を `req.body` の項目として受け取り、型や範囲を確認するため |

**実装上の工夫**

入力した文字列は `trim()` で前後の空白を除き、必須項目・型・範囲を確認する。IDや回数には `Number.isSafeInteger()` を使い、安全に扱える整数かどうかを調べる。IDは配列内の位置と別に管理するため、あるデータを削除した後も残ったデータのIDは変わらない。

JavaScriptファイルの先頭に置く `'use strict';` は、宣言していない変数への代入などをエラーとして扱う指定である。[MDNのstrict modeの説明](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Strict_mode)

## 8. 実装後の動作確認

ブラウザで3つのアプリケーションの操作を確認し、APIへ直接リクエストを送って入力値とHTTPステータスを確認した。次の表は再確認に使える項目と期待する動作を示す。

| 確認する操作 | 期待する結果 |
|---|---|
| 一覧を開く | 対象の配列のデータだけが表示される |
| 詳細リンクを押す | 選んだIDの全項目が表示される |
| 正しい内容を追加する | IDが発行され、一覧と詳細に反映される |
| 既存の内容を変更する | 同じIDの内容だけが変わる |
| 削除を取り消す | データが残る |
| 削除を実行する | 対象だけが消え、一覧に戻る |
| 1件削除した後に追加する | 発行済みIDを再利用せず、新しいIDになる |
| 必須項目を空欄にする | 登録せず、400と理由が返る |
| 競技名に選択肢以外の値を送る | 登録・変更しない |
| 回数に0・負数・小数を送る | 練習記録を登録・変更しない |
| 存在しない日付を送る | 練習記録・大会結果を登録・変更しない |
| 存在しないIDを指定する | 詳細・変更・削除で404が返る |
| すべて削除して一覧を開く | 0件の案内と追加リンクが表示される |
| サーバーを再起動する | 変更内容が消え、初期データに戻る |

## 9. 参照資料

第11回「ドキュメント」の補足3に沿って設計を整理した。Markdownの書式は配布の `example.md`、ページ遷移図の書き方は `page_sequence.md` を参照した。[manaba 第11回 ドキュメント](https://cit.manaba.jp/ct/page_1946030c1673937)
