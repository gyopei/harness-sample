# 取り込み元の記録

RealWorld から取り込んだものの出どころを記録する。取り込んだものは、仕様の出発点にすぎず、**本PJの持ち物**として自由に編集してよい（[ADR-0002](../../docs/adr/0002-vendor-upstream-spec.md)）。取り込み元の更新は追いかけない。参考になる変更があれば、個別に取り込む。

| 項目 | 値 |
|---|---|
| 取り込み元 | https://github.com/realworld-apps/realworld （旧 gothinkster/realworld） |
| 取り込んだコミット | `4248dbe042138a357578c15a655a38c12abba353`（2026-11-20） |
| 取り込み日 | 2026-12-01 |
| ライセンス | MIT（[LICENSE](LICENSE)）。編集した後も LICENSE ファイルは残す。`assets/media/frameworks-*.svg` のロゴは対象外で、取り込んでいない |

## 取り込んだものと、今後の扱い

| 置き場所 | 取り込み元のパス | 扱い |
|---|---|---|
| [`packages/api-contract/openapi.yml`](../../packages/api-contract/openapi.yml) | `specs/api/openapi.yml` | API契約の正本として、本PJで保守する。2026-12-01 に、認証を IdP（OIDC）と Cookie セッションに変更（[ADR-0014](../../docs/adr/0014-authentication-with-cognito.md)）し、プロフィール画像（`image`）を削除（[ADR-0012](../../docs/adr/0012-no-external-resources.md)） |
| [`apps/web/src/app/styles.css`](../../apps/web/src/app/styles.css) | `assets/theme/styles.css` | SPA の見た目の土台として、本PJで保守する |
| [`apps/web/public/default-avatar.svg`](../../apps/web/public/default-avatar.svg) | `assets/media/default-avatar.svg` | 全ユーザー共通のアバター。SPA から自前で配信する（[ADR-0012](../../docs/adr/0012-no-external-resources.md)） |
