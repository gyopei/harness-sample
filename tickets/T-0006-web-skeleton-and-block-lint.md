---
id: T-0006
title: apps/web の骨組みを作り、ブロックの依存の向きと dangerouslySetInnerHTML を lint で検査する
type: harness
status: review
refs: [QS-03]
---

# T-0006 apps/web の骨組みを作り、ブロックの依存の向きと dangerouslySetInnerHTML を lint で検査する

## なぜやるか

web のブロックの依存の向きと XSS の入り口の禁止を、最初の画面が入る前から機械で守るため。ブロックの定義は [web の構造](../docs/architecture/web.md#ブロック)、XSS は [XSS 対策](../docs/concepts/xss.md)。

## やること

- `apps/web` を作る（Vite、React、TanStack Router（ルートはコードで定義）、TanStack Query、QueryClient）
- 取り込んだ `styles.css`、npm から取り込むフォントとアイコン、`default-avatar.svg` を自前で配信する（[ADR-0012](../docs/adr/0012-no-external-resources.md)）
- Vite の proxy で `/api` を api に転送する
- web の開発サーバーを `just` から起動できるようにし、README のローカルでの動かし方に足す。設計書の `pnpm dev` の記述（[デプロイ](../docs/architecture/deployment.md)）を、just のコマンドに合わせる（[ADR-0022](../docs/adr/0022-just-as-single-entrypoint.md)）
- eslint-plugin-boundaries でブロックの依存を図の矢印だけにし、`dangerouslySetInnerHTML` を禁じる
- 実装に移した「実装までの決定事項」は、設計書から消す（[書き方の約束](../docs/README.md#書き方の約束)）。

## やらないこと

- 画面の中身（T-0019 以降）
- api/client（T-0018）
- CSP のヘッダー（配信の設定として infra で扱う）

## 完了条件

- [ ] （検査）`dangerouslySetInnerHTML` を書くと `just lint` が落ち、消すと通る
- [ ] （検査）components から api/client を import すると `just lint` が落ち、消すと通る
- [ ] （レビュー）開発サーバーで、外部のオリジンへのリクエストが1つもない

## メモ

前提: T-0001

web の開発サーバーは、別の名前のコマンドを作らず、`just dev` に足す。`just dev` は、Compose の起動（`just up`）とマイグレーションを流してから、web と api をホストで並列に起動するコマンドにする（[ADR-0009](../docs/adr/0009-local-environment.md) のとおり、アプリはホストで動かす）。api だけ、web だけを起動するコマンドは、必要になるまで作らない。T-0004 の作業者のレビュー（2026-12-07）から。

### AI レビュー

範囲外で見つけた作業

- api の層の lint のテストで、`it.each` のテスト名 `"…への$nameで落ちる"` が `undefined` になる（Vitest が `$nameで` を1つのキーとして読む）。チケットは起こしていない。

実装中に足した観点

- web の lint は、`.ts` と `.tsx` だけでなく、`.js`、`.jsx`、`.mjs`、`.cjs`、`.mts`、`.cts` にもかける（`eslint.config.js` の web の `files`）。拡張子を変えるだけで、依存の向きと `dangerouslySetInnerHTML` の検査を抜けられたため。
- api/client のほかのブロックで、`fetch` と `XMLHttpRequest` を lint で禁じた。web.md の表が、pages と components の「API を呼ぶ」の守り方を lint としていたため。
- `dangerouslySetInnerHTML` は、JSX の属性だけでなく、名前が識別子、文字列、テンプレートリテラルとして書かれたものを止める。
- `just dev` を実際に起動し、headless Chromium でページを開いた。27件のリクエストはすべて `localhost:5173` 宛てで、フォント、アイコン、アバターは 200 だった。`/api` の転送と、web と api の一方を止めるともう一方も止まることも確かめた。

判断したこと

- lint の約束は、閉じた範囲で書く。禁じる書き方を足すたびに、レビューで別の書き方の抜け道が見つかったため。通信は、名前（`fetch`、`XMLHttpRequest`）× 参照の仕方（そのまま、`window`、`globalThis`、`self` のすぐ下のプロパティ、分割代入）に限り、テストもこの表から作る。別名、2段たどる参照、ほかの通信の機能、通信のライブラリ、文字列をつないで作った `dangerouslySetInnerHTML` は lint の外で、レビューと XSS の E2E で見ると web.md に書いた。pages と components の「API を呼ぶ」の守り方は、api/client を import できないことにした。
- 図に app → features の矢印を足した（このチケットで、ブロックの定義そのものを変えた）。ADR-0010 と web.md はルートの loader で先に読み始めるとし、読み込みの定義は features に置く。ルートを定義する app から features へ届かなければ、最初の loader で lint に止められる。ADR-0010 の決定に図を合わせる直しなので、ADR は書いていない。
- `@tanstack/react-router` が入れるエージェント向けのスキル（SKILL.md 3つ）を、`pnpm-workspace.yaml` の `permissions` で断った。依存を上げるたびに、AGENTS.md の外からエージェントへの指示が入る経路になるため。
- `styles.css` と `default-avatar.svg` は、`spec/realworld/` から `apps/web/` に移した（`spec/realworld/UPSTREAM.md`）。ADR-0012 の本文の `spec/realworld/assets/` は記録なので直していない。
- アイコンは `ionicons` 2.0.1 に固定した。取り込んだテンプレートのクラス名（`ion-heart` など）がこの版のもので、3以降は別の仕組みになっている。
- Vite の proxy は `/api` を書き換えずに api へ転送する。CloudFront も `/api/*` をそのまま関数 URL に転送するので、api は `/api` の下で受ける前提になる（[デプロイ](../docs/architecture/deployment.md)）。

気づいたが手を付けなかった観点

- `apps/web/src` の外にある実在のファイルへの相対パスの import は、lint で止まらない（`boundaries/include` の外）。`@conduit/api-contract` からの import も external として通る。T-0018 で fetch の関数を生成して置くときに、api/client からしか届かないようにする必要がある。
- どのブロックからも使える置き場（Bulletproof React の `lib`、Feature-Sliced Design の `shared`）がない。どのブロックにも入らないファイルは lint で落ちるので、最初に必要になるチケットで決める。
- features どうしの import を許している。Bulletproof React と Feature-Sliced Design は勧めていないが、フォローの反映で profiles と articles のキャッシュをまたぐのが要件なので、そのままにした。
- eslint-plugin-boundaries は、ESLint の `cwd` ではなくプロセスのカレントディレクトリを基準にパスを照合しているように見える（レビュー役の観察。確かめていない）。`just` はリポジトリのルートで動くので、完了条件には響かない。api の層の lint も同じ形。

見ていない範囲

- 完了条件の「（レビュー）外部のオリジンへのリクエストがない」は、作業者のブラウザでは確かめていない。上の headless Chromium での確認だけ。
- レビュー役は開発サーバーを起動していない。`just check` は実装役が実行して通った（403件）。
- レビュー役は、`docs/concepts/auth.md`、`docs/concepts/errors.md`、`docs/risks.md`、`pnpm-lock.yaml` を読んでいない。
