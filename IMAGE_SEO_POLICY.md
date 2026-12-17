# 全サイト共通 画像SEO・権利情報規約

2026-12-17

## 必ず分離する情報
- 作品・物品・配信作品の所蔵者、画像提供者、掲載元、撮影者、原画の制作者、著作権者、許諾主体を混同しない。
- DJ KIYO アーカイブの全掲載作品は本人確認済み DJ Naoyaman Collection（宮崎直哉所蔵）。この確認は画像権利を含まない。他サイトにはそのまま転用しない。
- 画像種別は original_artwork（原画資料）、source_photo（実物写真資料・撮影者未確定を含む）、collection_photo（所蔵品を撮ったことが確認された写真）、reference_reconstruction（参考復元）、self_made_ogp（サイト制作の共有カード・第三者素材を含むことがある）、unverified（資料種別未確認）。
- 原画・写真・参考復元・OGPを同じ画像とみなさない。参考復元は実物と誤認しない表示にする。
- 出典や画像提供者を creator として転記しない。書籍や史料の年代のみからパブリックドメインを断定しない。

## Google 画像メタデータ
画像ごとに URL、著作権表示、ライセンス、制作者、利用許諾取得ページを確認する。後者4項目は確認済みの根拠があるものだけ JSON-LD へ出力する。未確認は省略。著作権者の名前を自動補完しない。サイトの GitHub コードライセンスを画像に流用しない。
- copyrightNotice は実際の著作権表示。
- creator は根拠を確認した Person または Organization。
- license は当該画像に適用する有効な HTTPS ライセンスURL。
- acquireLicensePage は当該画像の利用許諾を実際に取得できる HTTPS URL。単なる問い合わせ先や出典は代用不可。
- 根拠は image-rights.json の images[画像パス].rights[フィールド] に status=verified、value、evidence として記録。分類の上書きには kindEvidence が必要。公開不適切な契約書等は公開せず、公開可能な証跡識別子を使う。
- 複合画像はすべての要素の権利確認なしに一括ライセンスを宣言しない。

公式仕様 https://developers.google.com/search/docs/appearance/structured-data/image-license-metadata

## 検索品質と公開前検査
作品名・名義・版・図柄を正確に反映した画像alt、実際の画像URL、出典、canonical、OGPとそのalt、サイトマップを整合させる。装飾画像は空alt可。参考復元は作品そのものの公式画像と区別。画像を改変した場合は種別と出典を更新する。

サイトの生成処理で scripts/image_metadata.py を利用し、公開HTMLと画像台帳を同じ入力から作る。DJ KIYO は python scripts/build.py で docs/image-inventory.json を生成する。旧rendererは所蔵表記・OGP権利ゲートのみ対応し、完全な画像台帳検査は catalog renderer が対象。
共通監査 python scripts/audit_image_seo.py --root docs --site-url https://example.org/ --inventory docs/image-inventory.json
台帳がないサイトは --inventory を省いて初期検査可能（権利情報の独立検証は未実施扱い）。サイトに応じて出力ルートを変える。
自動検査で JSON-LD の構文、HTTPS URL、ローカル画像の存在、alt属性、台帳の権利値、画像サイトマップの整合を確認。任意4項目の未設定は警告。虚偽を機械で完全判定することはできないため根拠の真偽と許諾範囲は人が確認する。外部URLの到達性や画像内部 IPTC/EXIF、srcset、CSS背景画像は別途検査する。
