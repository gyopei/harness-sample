---
id: T-0042
title: Vercel の react-best-practices をそのまま取り込んで本PJに合わせ、既存の web を見直す
type: harness
status: review
refs: []
---

# T-0042 Vercel の react-best-practices をそのまま取り込んで本PJに合わせ、既存の web を見直す

## なぜやるか

これから T-0020〜T-0025 で web の画面を作る。今のハーネスには React の書き方の約束がなく、eslint にも React の規則を入れていない。画面を作り始める前に、React のコードを書くときと見直すときに読むスキルを置く（作業者、2026-12-11）。

取り込み元は [vercel-labs/agent-skills の react-best-practices](https://github.com/vercel-labs/agent-skills/tree/main/skills/react-best-practices)（MIT License）。8 つの分類に 70 の規則がある（2026-12-11 の SKILL.md）が、Next.js と SSR を前提にした規則（`server-` など）と、SWR を前提にしたデータの読み方を含む。本PJの web は SSR を使わない SPA で、データは TanStack Router と TanStack Query で読む（[web の構造](../docs/architecture/web.md)）。

## やること

- 取り込み元の skills/react-best-practices を、`.claude/skills/` にそのまま取り込む。`disable-model-invocation` は付けない
- 本PJにそぐわないところ（Next.js と SSR を前提にした規則、SWR を前提にしたデータの読み方）は、SKILL.md に補記して合わせる。取り込んだ本文には手を入れない
- 既存の web（`apps/web/src/`。生成した `endpoints.ts` は除く）を、入れたスキルで見直し、指摘を `.work/T-0042/` に残す
- 指摘のうち、このチケットの中で直せるものを直す
- レビュー役（`.claude/agents/reviewer.md`）の観点に、web の React の書き方を足す（作業者、2026-12-11）

## やらないこと

- AGENTS.md に入口の行を足すこと（説明文が入口。[T-0036](T-0036-situational-skills.md) と同じ扱い）
- eslint に React の規則（`eslint-plugin-react-hooks` など）を入れること
- まだない画面（T-0020〜T-0025）の分を先回りして作ること
- 直すと設計書を変えることになる指摘を直すこと（下書きにして作業者に戻す）

## 完了条件

- [ ] （レビュー）SKILL.md の補記に、Next.js と SSR を前提にした規則が当てはまらないこと、データの読み方は TanStack Router と TanStack Query を前提にすることが書いてある
- [ ] （レビュー）スキルに、取り込み元と許諾の表示がある
- [ ] （レビュー）既存の web の見直しの指摘が、直した、直さない理由、下書きのどれかに仕分けてある

## メモ

前提: なし。T-0020 より先にやる（作業者、2026-12-11）。

[vercel/vercel-plugin の react-best-practices](https://github.com/vercel/vercel-plugin/tree/main/skills/react-best-practices)（Apache-2.0）は、vercel-labs/agent-skills の版を写したものだと SKILL.md に書いてある。取り込み元には写しではなく元の vercel-labs/agent-skills を使う。

はじめは、かみくだいた日本語の SKILL.md を置く範囲だった。規則ごとのコード例（`rules/`）が入らず、元のスキルと別物になるので、そのまま取り込んで補記する範囲に変えた（作業者、2026-12-11）。

### AI レビュー

範囲外で見つけた作業: なし

判断したこと

- 取り込み元（vercel-labs/agent-skills の skills/react-best-practices、コミット 5a37a63）は手を入れずに写し、本PJに合わないところは SKILL.md の「本PJでの扱い」の節に補記した。Next.js と SSR の規則は当てはまらないこと、SWR でデータを読む規則（`client-swr-dedup`）は TanStack Query に置き換えて読むこと
- 取り込み元の AGENTS.md の相対リンクの切れ（3つ）は直さず、`.remarkignore` でこのディレクトリを Markdown のリンク検査から外した。取り込み元のまま保つため
- 許諾の表示は、取り込み元にある MIT と `author: vercel` だけ。取り込み元に LICENSE の本文も著作権の表示もない（作業者の判断で、このままとした）
- 既存の web の見直しで、起動時の `GET /api/user` を `AuthProvider` の effect から `main.tsx` に移した（`advanced-init-once`）。開発時に `StrictMode` で2回呼んでいた。`just dev` で開き、Playwright でリクエストを数えて、2回が1回になったことを確かめた
- レビュー役の観点に、web の React の書き方を足した（作業者の指示）。差分が `apps/web/` の React のコードに触れるときだけ見る

気づいたが手を付けなかった観点

- 起動時の `GET /api/user` が1回だけであることを確かめるテストはない。2回になるのは開発時の `StrictMode` だけで、E2E は本番ビルドを見るため起きない
- `/login` は IdP への移動を effect で行う（`apps/web/src/pages/login.tsx:7`）。開発時は2回走るが同じ URL への移動で、利用者に見える違いはない
- `rendering-resource-hints`（フォントの `preload`）は、読み込みを測っていないので入れていない
- `async-dependencies` は better-all というパッケージを勧める。補記では止めていない

見ていない範囲

- レビュー役は、取り込み元のリポジトリを読んでいない（ネットワークを使わない）。写しが取り込み元と同じことは、実装役が `diff -r` で確かめた
- レビュー役の定義に足した観点は、このチケットのレビューでは使っていない。定義はセッションの開始時に読まれるため
- `client-swr-dedup` の置き換えの補記を直した最後の差分（SKILL.md の1文）は、作業者の判断でレビュー役に見せていない
