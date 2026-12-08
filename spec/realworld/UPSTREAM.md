# 取り込み元の記録

このディレクトリは RealWorld の仕様を出発点として取り込んだもので、**本PJの持ち物**として自由に編集してよい（[ADR-0002](../../docs/adr/0002-vendor-upstream-spec.md)）。取り込み元の更新は追いかけない。参考になる変更があれば、個別に取り込む。

| 項目 | 値 |
|---|---|
| 取り込み元 | https://github.com/realworld-apps/realworld （旧 gothinkster/realworld） |
| 取り込んだコミット | `4248dbe042138a357578c15a655a38c12abba353`（2026-11-20） |
| 取り込み日 | 2026-12-01 |
| ライセンス | MIT（[LICENSE](LICENSE)）。編集した後も LICENSE ファイルは残す。`assets/media/frameworks-*.svg` のロゴは対象外で、取り込んでいない |

## 取り込んだものと、今後の扱い

| このディレクトリ | 取り込み元のパス | 今後の扱い |
|---|---|---|
| [`packages/api-contract/openapi.yml`](../../packages/api-contract/openapi.yml) | `specs/api/openapi.yml` | API契約の正本として、本PJで保守する。2026-12-01 に、認証を IdP（OIDC）と Cookie セッションに変更（[ADR-0014](../../docs/adr/0014-authentication-with-cognito.md)）し、プロフィール画像（`image`）を削除（[ADR-0012](../../docs/adr/0012-no-external-resources.md)） |
| `api/hurl/` | `specs/api/hurl/` | Vitest に移植したら削除する（[ADR-0011](../../docs/adr/0011-api-test-with-vitest.md)） |
| `api/bruno/`、`api/*.sh`、`api/hurl-to-bruno.js` | `specs/api/` | Hurl と一緒に削除する |
| `e2e/` | `specs/e2e/` | 本PJのE2Eとして保守する。画面を作るチケットで1つずつ `apps/web/e2e/` に移し、移したものはここから消す |
| `docs/` | `docs/src/content/docs/{specifications,implementation-creation}/` | 参考資料。設計書（`docs/`）と食い違ったら設計書が優先 |
| [`apps/web/src/app/styles.css`](../../apps/web/src/app/styles.css) | `assets/theme/styles.css` | SPA の見た目の土台として、本PJで保守する |
| [`apps/web/public/default-avatar.svg`](../../apps/web/public/default-avatar.svg) | `assets/media/default-avatar.svg` | 全ユーザー共通のアバター。SPA から自前で配信する（[ADR-0012](../../docs/adr/0012-no-external-resources.md)） |
