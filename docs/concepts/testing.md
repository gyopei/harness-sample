# テストと品質ゲート

| 種類 | ツール | 対象 | CIでの扱い |
|---|---|---|---|
| 静的検査 | ESLint（eslint-plugin-boundaries）、tsc、remark-validate-links | 依存の向き、`dangerouslySetInnerHTML` の禁止、型、Markdown のリンク切れ（リンク先のファイルと見出し。外部の URL は見ない） | 必須 |
| 単体テスト | Vitest | DB やブラウザを使わない純粋なロジック。api はドメイン関数が中心。web は、API のエラーの正規化、お気に入りとフォローのあとのキャッシュの書き換え、URL のクエリの検証 | 必須 |
| API契約テスト | Vitest ＋ `app.request()` ＋ 実際の PostgreSQL | OpenAPI の契約（ステータス、応答の形、エラーの文言、認可、Cookie、CSRF）。すべての応答を OpenAPI のスキーマと照合する。OpenAPI のすべての操作に置く。Hurl から移植する（`apps/api/test/contract/`） | 必須・全件合格 |
| API結合テスト | 同上 | SQL の振る舞い（集約、制約、カスケード、冪等性）（`apps/api/test/integration/`） | 必須 |
| E2E | Playwright ＋ mock-oauth2-server | 画面を通した主要な流れ、SPA の約束事、XSS。API の応答を差し替える（`page.route()`）テストは、画面の部品の結合テストの役割を持つ（`apps/web/e2e/`） | 必須・全件合格 |
| スモーク | Vitest（`BASE_URL` で stg に送る） | デプロイ後の stg で、ログインせずに確かめられること（`/healthz`、読み取りの API、CloudFront の OAC を通る更新の操作、CSP のヘッダー） | デプロイのたび。失敗したら切り戻す |
| ログインの確認 | Playwright | スモークに合格した stg で、Cognito を通したログイン | デプロイのたび。失敗しても切り戻さず、知らせる |

理由は [ADR-0011](../adr/0011-api-test-with-vitest.md)。

- 検査はすべて `just check` から走らせる。CI も同じコマンドを使う。検査を足すときは `just check` に入れる（[ADR-0022](../adr/0022-just-as-single-entrypoint.md)）。
- 単体テストは DB を使わない。DB をモックしたトランザクションスクリプトのテストは書かない（SQL を確かめられず、モックの想定をなぞるだけになるため）。
- web では、画面の部品のテストの仕組み（部品だけを描画して確かめるもの）は、今は入れない。API を差し替える E2E と範囲が重なるため。E2E では遅すぎる、または確かめにくい振る舞いが出てきたら、Vitest のブラウザモードで入れる。
- APIテストは、画面から見えないこと（直接の API 呼び出しによる認可の回避、応答の形）を確かめ、E2E より先に速く失敗する。E2E は、フロントとバックをつないだときにしか分からないことに絞る。
- ログイン済みの状態は、APIテストではユーザーとセッションを DB に直接作り、E2E では模擬の IdP の画面を通して作る。ログインを素通りさせる裏口は作らない（[ADR-0014](../adr/0014-authentication-with-cognito.md)）。
- APIテストは、Compose の PostgreSQL に、テストごとに空のデータベースを作って流し、終わったら消す。テストどうしでデータが混ざらず、並列に流せるようにするため。
- テストのデータは、テストの中で作る。local、ci、stg では、動かして確かめるためのシードデータ（`apps/api/seed/`）も入れる。

## 実装までの決定事項

実装の前に決めておくこと。実装したら、正本はコードとテストに移るので、この節からは消す。

- スモークテストの更新の操作は、ログインせずに正しい Origin と本文のハッシュを付けて `POST /api/articles` を送り、api の 401 を確かめる。OAC で止まれば 403 になるので区別できる。
- ログインの確認に使う Cognito のテスト用のユーザーは CDK で作り、パスワードは Secrets Manager に置く。GitHub Actions は、OIDC で引き受けたロールでパスワードを読む。
- 単体テストの対象は、slug の生成、セッションIDの生成とハッシュ、Origin の判定、入力の検証、エラーからステータスへの変換、認可の判定。

### Hurl からの移植

取り込んだ Hurl のテスト（`spec/realworld/api/hurl/`）は、1ファイルずつ Vitest の契約テストに移植する。

- 認証は Cookie セッションに合わせて書き換える。ユーザーとセッションはテストの準備で DB に直接作る（ログインと登録の API はない）。それ以外の判定は変えない。
- 移植の PR では、Hurl のアサーションと Vitest の期待値を1対1で突き合わせてレビューする（[R-01](../risks.md#リスク)）。
- 移植が終わるまで Hurl は消さない。終わったら、Hurl と Bruno のファイルを削除する。
- 現行の仕様とずれているテスト（パスワードでのログイン、`image` など）の扱いは [技術的負債](../risks.md#技術的負債) にある。
