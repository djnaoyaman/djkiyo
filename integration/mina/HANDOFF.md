# MINA に DJ KIYO MIXTAPE ARCHIVE を追加するパッチの記録

この資料は、公開前に作成した統合パッチの記録です。DJ KIYO は2026年12月12日に公開しました。MINAへの実際の統合内容と適用状況は [PR #32](https://github.com/djnaoyaman/djnaoyaman.github.io/pull/32) を参照してください。MINAで並行して進んだ更新に合わせて調整しているため、この旧パッチを現在のソースへ再適用しないでください。

以下はパッチ作成時点の構成と検証結果です。作品番号・件数・差分ファイル数はその時点の記録で、最新のMINAとは異なる場合があります。

## 適用元

- リポジトリ `djnaoyaman/djnaoyaman.github.io`
- ブランチ `main`
- 確認済みソースコミット `e2831f7e47485f764105f5adfad8bd48a677c87a`
- ソースツリー `a4b166b296cd4730f81b53283af01e0bc81d5b45`
- トップページ `index.html`
- 元の index.html blob SHA `77f0a5f2b772773af3da867b5710bdfdaf852fdf`
- 掲載先 `https://djnaoyaman.github.io/djkiyo/`
- recursive tree で AGENTS.md は見つかりませんでした。README.md の項目追加手順と docs/world-logo-policy.md を確認しています。

`source-manifest.json` に全ソースblob SHAと、変更18ファイルの旧SHA・新SHA・ローカルパスを保存しています。`original/` の取得済みファイルは全て、元のGitHub blob SHAと完全一致しています。`edited/` は公開適用対象の18ファイルだけを含みます。`mina-djkiyo.patch` は原本へ `git apply --check` が通る統合パッチです。

## 変更内容

23番目のWORLDとして「音楽」へ追加しました。タイトルは `DJ KIYO MIXTAPE ARCHIVE`。説明文は次のとおりです。

> DJ KIYOのミックステープを、作品と収録曲からたどるアーカイブ。タイトルやアーティストで検索し、各作品のトラックリストを読めます。制作はDJ Naoyaman。

既存22作品の順序・カード本文・ロゴ・リンク・JSON-LD項目はそのまま保持しています。カード、テキスト一覧、JSON-LD、llms資料、robots.txtのサイトマップ案内、表示件数、音楽の件数と、既存必須テストの期待件数を同期しました。

顔SVGは既存の crownR (663, -31) を23番目のリンクにしました。49頂点と90本のパスの幾何形状は変更していません。既存22リンクのマークアップもそのままです。追加点に接続する3辺のハイライト対象へ番号22を追加しました。

MINAのカード画像は、DJ KIYOサイトの承認済み C / Editorial ロゴ `docs/assets/brand/kiyo-horizontal-black-transparent.svg` を `assets/world-logos/djkiyo.svg` へ無加工でコピーしています。

- ロゴ SHA256 `60d21c767d8d7eefff0e6835caacdc8e40f98191804c1a3e06de1260b2ccf592`
- SVG寸法 1800 × 420
- ソース公開予定URL `https://djnaoyaman.github.io/djkiyo/assets/brand/kiyo-horizontal-black-transparent.svg`

共通CSSは印刷時の件数だけを22から23へ変更しています。index.htmlのCSSとworld-atlas.jsの版番号を `20261212-djkiyo` に更新しました。既存の公開更新日は2026-12-12 JSTのため、同日作業では site-update.json と他4ページの変更は不要です。後日に公開する場合はREADMEの既存手順に従って日付を同期してください。

## 変更パス

公開内容と資料10ファイル

- `index.html`
- `world-atlas.js`
- `maisons.css`
- `llms.txt`
- `llms-full.txt`
- `robots.txt`
- `README.md`
- `assets/world-logos/djkiyo.svg`
- `docs/world-logos.json`
- `docs/world-logo-policy.md`

既存検査の期待値同期8ファイル

- `tests/check-content.py`
- `tests/check-world-logos.py`
- `tests/check-world-portrait.py`
- `tests/test-profile.py`
- `tests/test-site.py`
- `tests/test-buncho-entry.py`
- `tests/test-card-logos.py`
- `tests/test-world-atlas.py`

## 検証結果

- `git apply --check ../mina-djkiyo.patch` 成功。
- 取得済み原本のGit blob SHA一致を全件確認。
- `tests/check-world-portrait.py` 成功。承認済み顔SVGのdigest、49頂点、90辺、既存14リンクを含む全旧リンク、26個のsupport点を確認。
- `scripts/site-update-date.py --check-content` 成功。5公開ページの2026-12-12 JST表示の一致を確認。
- `node --check edited/world-atlas.js` 成功。
- `node --check original/site.js` 成功。
- 変更したPythonテスト8ファイルの構文確認成功。
- 既存22カード・既存22ノードのHTML完全一致、旧JSON-LD全22項目の保持、新23項目の同期、音楽5／表現6／自然文化5／暮らし学び7、ID一意、説明文とllmsの一致、GA loader一回のみを確認。

ブラウザ確認は実行準備時に、この環境の `/usr/bin/chromium` が参照する本体バイナリ不在で起動できませんでした。親エージェントの指示により追加サーバー起動等はせず、静的検証で終了しています。元リポジトリ全資産を取得したチェックアウトではないため、全CIをローカル実行したという意味ではありません。公開適用時には元リポジトリの既存CIを実行してください。

## 既存GA4と計測規約

測定IDは `G-PT03XG7KQR`。確認元は `analytics.js` と `docs/analytics-events.md`、README.mdです。

```html
<script data-mina-ga async src="https://www.googletagmanager.com/gtag/js?id=G-PT03XG7KQR"></script>
<script src="/analytics.js?v=20261123-events" defer></script>
```

analytics.js は `window.__minaAnalyticsStarted` と `script[data-mina-ga]` で初期化の重複を抑止し、dataLayer・gtagを設定します。`ga-disable-G-PT03XG7KQR` を尊重し、GA4のconfig/page_viewを重ねて追加しない方針です。

MINA固有イベントは `creator_site_visit`（同一originの作品リンクの選択、target_site）、`select_filter`（実際に変えた分類）、`share`（共有API・クリップボード成功）です。自由入力・検索文字列等を独自パラメータに含めず、send_toを測定IDへ固定します。`minaTrack` の追加イベントは `page_location` をMINAトップへ固定するため、DJ KIYO側にこのヘルパーをそのまま流用する場合はサイト固有URLを合わせる必要があります。

404は未知URLをそのまま送らず、固定の `https://djnaoyaman.github.io/404.html` と空のreferrerを使用します。既存CSPはGoogleタグ・GAの通信先を限定して許可しています。GA4管理画面のカスタムディメンション登録・実受信確認は、このパッチの検証対象ではありません。
