# テストと品質ゲート

| 種類 | ツール | 対象 | CIでの扱い |
|---|---|---|---|
| 静的検査 | ESLint（eslint-plugin-boundaries）、tsc、remark-validate-links、Betterleaks、actionlint（shellcheck）、zizmor | 依存の向き、`dangerouslySetInnerHTML` の禁止、テストの skip と only、理由のない lint の無効化、型、Markdown のリンク切れ（リンク先のファイルと見出し。外部の URL は見ない）、秘密に見える値（作業ツリーのファイル。git の履歴と `.work/` は見ない）、GitHub Actions のワークフロー（書き方の誤り、`run:` の中のシェル、`run:` への値の埋め込み、`permissions` の書き忘れ、SHA で固定していない action など）、依存の守りの設定（`pnpm-workspace.yaml` の値が弱められていないか） | 必須 |
| 単体テスト | Vitest | DB やブラウザを使わない純粋なロジック。api はドメイン関数が中心。web は、画面を描画せずに確かめられるロジックと、操作せずに描画だけで確かめられる部品 | 必須 |
| API契約テスト | Vitest ＋ `app.request()` ＋ 実際の PostgreSQL | OpenAPI の契約（ステータス、応答の形、エラーの文言、認可、Cookie、CSRF）。すべての応答を OpenAPI のスキーマと照合する。OpenAPI のすべての操作に置く（`apps/api/test/contract/`） | 必須・全件合格 |
| API結合テスト | 同上 | SQL の振る舞い（集約、制約、カスケード、冪等性）（`apps/api/test/integration/`） | 必須 |
| E2E | Playwright ＋ mock-oauth2-server | 画面を通した主要な流れ、SPA の約束事、XSS。API の応答を差し替える（`page.route()`）テストは、状態ごとの画面の見え方を確かめる（`apps/web/e2e/`） | 必須・全件合格 |
| スモーク | Vitest（`BASE_URL` で stg に送る） | デプロイ後の stg で、ログインせずに確かめられること（`/healthz`、読み取りの API、CloudFront の OAC を通る更新の操作、CSP のヘッダー） | デプロイのたび。失敗したら切り戻す |
| ログインの確認 | Playwright | スモークに合格した stg で、Cognito を通したログイン | デプロイのたび。失敗しても切り戻さず、知らせる |

理由は [ADR-0011](../adr/0011-api-test-with-vitest.md)。

- 検査はすべて `just check` から走らせる。CI も同じコマンドを使う。検査を足すときは `just check` に入れる（[ADR-0022](../adr/0022-just-as-single-entrypoint.md)）。
- テストの `.skip`、`.skipIf`、`.only`、`.todo`、`.fixme` は ESLint で落とす。`.only` は Vitest の `--allowOnly=false`（`just test`）と Playwright の `forbidOnly` でも落とす。lint を無効にするコメントは、理由（`-- ` のあと）がないときと、何も止めていないときに落とす。止めるのはありがちな書き方だけで、`it["skip"]`、`{ skip: true }`、早い `return`、検査の設定の変更のような迂回が見つかっても、規則を足して追わない。迂回と、書かれた理由が妥当かは、レビュー役と人が差分で見る。
- 秘密の検出で誤検知を除くときは、`.betterleaksignore` に値の SHA-256 を足し、その上の行に値と理由を書く。行末のコメント（`betterleaks:allow`）では除けない。パスごと外すのは `.betterleaks.toml` の `prefilter`、形でまとめて捨てるのは同じファイルの `filter` で、理由を同じファイルに書く。テストのメールアドレスは `@example.com` にすれば、除き方を足さずに済む（[ADR-0037](../adr/0037-secret-detection-with-betterleaks.md)）。
- zizmor は `--offline` で流し、GitHub に問い合わせる検査を外す。外のデータに照らすと、同じ変更でも日によって結果が変わるため。固定した SHA がその action のリポジトリのコミットか、既知の脆弱性のある版かは、機械では見ない（[ADR-0038](../adr/0038-workflow-security-with-zizmor-and-actionlint.md)）。
- 依存の守り（公開から1週間たっていない版、出どころの証明が弱くなった版、推移的な依存の git や tarball の URL、決めていないインストールのスクリプトを入れない）は、pnpm がインストールのときにかける。`--frozen-lockfile` でも lockfile のすべての項目にかけ直すので、CI の `just install` で毎回かかる。`just supply-chain` は、`pnpm-workspace.yaml` の設定が弱められていないかを見る。`trustPolicy` で止まった版を除くときは、`trustPolicyExclude` に版まで指定して足し、その上の行に理由を書く。足した依存が意図したパッケージかは機械では見ず、PR の差分を人が見る。既知の脆弱性とライセンスは検査しない（[ADR-0039](../adr/0039-dependency-supply-chain-with-pnpm-settings.md)）。
- 1つの振る舞いは、確かめられるいちばん下の層で網羅する。層は下から、単体テスト、APIテスト、E2E の順。考え方はテストピラミッドによる（[TestPyramid](https://martinfowler.com/bliki/TestPyramid.html)、[The Practical Test Pyramid](https://martinfowler.com/articles/practical-test-pyramid.html)）。
- E2E は、フロントとバックをつないだときか、本物のブラウザでしか分からないことに絞る。流れごとの正常系の主な手順、URL とブラウザの履歴、Cookie とプロキシ、IdP への移動、状態ごとの画面の見え方がこれに当たる。入力の種類や分岐ごとの網羅は、E2E でしない。
- E2E で見つけた不具合は、直す前に下の層のテストで再現する。下の層で確かめたことを、E2E で繰り返さない。
- 単体テストは DB を使わない。DB をモックしたトランザクションスクリプトのテストは書かない（SQL を確かめられず、モックの想定をなぞるだけになるため）。
- web では、部品を描画して操作するテストの仕組みは、今は入れない。ロジックは単体テストで網羅し、状態ごとの見え方は API を差し替える E2E で確かめるため。操作せずに描画だけで確かめられる部品（Markdown の描画など）は、単体テストで `react-dom/server` の `renderToStaticMarkup` を使って HTML にし、文字列で比べる。操作が要る部品の振る舞いを E2E で網羅しそうになったら、Vitest のブラウザモードで入れる。
- APIテストは、画面から見えないこと（直接の API 呼び出しによる認可の回避、応答の形）を確かめ、E2E より先に速く失敗する。
- ログイン済みの状態は、APIテストではユーザーとセッションを DB に直接作り、E2E では模擬の IdP の画面を通して作る。ログインを素通りさせる裏口は作らない（[ADR-0014](../adr/0014-authentication-with-cognito.md)）。
- APIテストは、Compose の PostgreSQL に、テストごとに空のデータベースを作って流し、終わったら消す。テストどうしでデータが混ざらず、並列に流せるようにするため。
- テストのデータは、テストの中で作る。local と stg では、動かして確かめるためのシードデータ（`apps/api/seed/`）も入れる。

## 実装までの決定事項

実装の前に決めておくこと。実装したら、正本はコードとテストに移るので、この節からは消す。

- スモークテストの更新の操作は、ログインせずに正しい Origin とリクエストボディのハッシュを付けて `POST /api/articles` を送り、api の 401 を確かめる。OAC で止まれば 403 になるので区別できる。
- ログインの確認に使う Cognito のテスト用のユーザーは CDK で作り、パスワードは Secrets Manager に置く。GitHub Actions は、OIDC で引き受けたロールでパスワードを読む。
