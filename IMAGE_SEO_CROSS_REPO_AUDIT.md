# 公開リポジトリ画像SEO 初期横断検査（2026-12-17）

GitHub連携で取得できた djnaoyaman 所有の公開32リポジトリを対象。DJ KIYO以外の31件で main の index.html、docs/index.html、public/index.html、dist/index.html の順に確認した。トップページの静的HTMLのみ。下層ページ・実URL・動的画像・権利証跡は未検査。

| Repository | Path | img | alt無し | OGP | OGP alt | ImageObject | 4権利項目の設定数（順にcopyrightNotice/license/creator/acquireLicensePage） | JSON-LD parse errors |
|---|---|---:|---:|---|---|---:|---|---:|
| 1minutes | index.html | 2 | 0 | 有 | 有 | 0 | 0/0/0/0 | 0 |
| beforeweeat | index.html | 10 | 0 | 有 | 有 | 0 | 0/0/0/0 | 0 |
| bookkeeping | dist/index.html | 2 | 0 | 有 | 有 | 0 | 0/0/0/0 | 0 |
| bpc-images | index.html | 39 | 0 | 有 | 有 | 0 | 0/0/0/0 | 0 |
| bpc-media | index.html | 36 | 0 | 有 | 有 | 0 | 0/0/0/0 | 0 |
| bpc-site | index.html | 2 | 0 | 有 | 有 | 0 | 0/0/0/0 | 0 |
| buncho-ureshi | 未取得 | — | — | — | — | — | — | — |
| chems | 未取得 | — | — | — | — | — | — | — |
| cratediggin | 未取得 | — | — | — | — | — | — | — |
| design-lineage | index.html | 27 | 0 | 有 | 有 | 0 | 0/0/0/0 | 0 |
| djnaoyaman.github.io | index.html | 27 | 0 | 有 | 有 | 1 | 0/0/0/0 | 0 |
| earthnumber | index.html | 4 | 0 | 有 | 有 | 1 | 0/0/0/0 | 0 |
| form_tone | docs/index.html | 2 | 0 | 無 | 無 | 0 | 0/0/0/0 | 0 |
| gooooooooood_expression | dist/index.html | 2 | 0 | 有 | 有 | 0 | 0/0/0/0 | 0 |
| gyokuyo | docs/index.html | 0 | 0 | 無 | 無 | 0 | 0/0/0/0 | 0 |
| jomon-yayoi | index.html | 5 | 0 | 有 | 有 | 1 | 0/0/0/0 | 0 |
| keyboardinuts | 未取得 | — | — | — | — | — | — | — |
| konokokinoko | docs/index.html | 8 | 0 | 有 | 有 | 0 | 0/0/0/0 | 0 |
| kuranpo | index.html | 4 | 0 | 有 | 有 | 0 | 0/0/0/0 | 0 |
| kuranpo-azumakagami-images | index.html | 1 | 0 | 有 | 有 | 1 | 0/0/0/0 | 0 |
| mosimo | dist/index.html | 0 | 0 | 有 | 有 | 0 | 0/0/0/0 | 0 |
| omochi-touch | index.html | 4 | 0 | 有 | 有 | 0 | 0/0/0/0 | 0 |
| ppp | index.html | 2 | 0 | 有 | 有 | 0 | 0/0/0/0 | 0 |
| premiumcuts | 未取得 | — | — | — | — | — | — | — |
| sakanamushi | index.html | 0 | 0 | 有 | 有 | 0 | 0/0/0/0 | 0 |
| sanreikotaiyoku | index.html | 5 | 0 | 有 | 有 | 2 | 0/0/0/0 | 0 |
| suburbia-classica | index.html | 0 | 0 | 有 | 有 | 0 | 0/0/0/0 | 0 |
| tetsugaku-collection | docs/index.html | 1 | 0 | 無 | 無 | 0 | 0/0/0/0 | 0 |
| tobigoro | 未取得 | — | — | — | — | — | — | — |
| yoshida-farmer | index.html | 14 | 0 | 有 | 有 | 1 | 0/0/0/0 | 0 |
| youkai | index.html | 5 | 0 | 有 | 有 | 0 | 0/0/0/0 | 0 |

未取得はファイル名候補で取得できなかったという意味であり、サイト不存在を意味しない。ImageObjectがないこと自体もGoogleの必須エラーではない。今後は各サイトの実際の公開ルートを特定し、全下層URL・生成処理と画像台帳を照合する。権利者確認前の一括補完は行わない。
