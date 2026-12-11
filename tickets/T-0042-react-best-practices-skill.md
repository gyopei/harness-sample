---
id: T-0042
title: React の書き方のスキルを Vercel の react-best-practices からかみくだいて入れ、既存の web を見直す
type: harness
status: doing
refs: []
---

# T-0042 React の書き方のスキルを Vercel の react-best-practices からかみくだいて入れ、既存の web を見直す

## なぜやるか

これから T-0020〜T-0025 で web の画面を作る。今のハーネスには React の書き方の約束がなく、eslint にも React の規則を入れていない。画面を作り始める前に、React のコードを書くときと見直すときに読むスキルを置く（作業者、2026-12-11）。

取り込み元は [vercel-labs/agent-skills の react-best-practices](https://github.com/vercel-labs/agent-skills/tree/main/skills/react-best-practices)（MIT License）。8 つの分類に 70 の規則がある（2026-12-11 の SKILL.md）が、Next.js と SSR を前提にした規則（`server-` など）と、SWR を前提にしたデータの読み方を含む。本PJの web は SSR を使わない SPA で、データは TanStack Router と TanStack Query で読む（[web の構造](../docs/architecture/web.md#技術)）。

## やること

- `.claude/skills/` に、React の書き方のスキルをかみくだいて置く。`disable-model-invocation` は付けず、説明文に読む場面（React のコンポーネントやフックを書くとき、見直すとき）を書く
  - 本PJで当てはまらない規則（Next.js、SSR、Server Components、SWR）は入れない
  - [web の構造](../docs/architecture/web.md) と食い違う規則は入れない。重なる分は書き写さずリンクする
- 既存の web（`apps/web/src/`。生成した `endpoints.ts` は除く）を、入れたスキルで見直し、指摘を `.work/T-0042/` に残す
- 指摘のうち、このチケットの中で直せるものを直す

## やらないこと

- AGENTS.md に入口の行を足すこと（説明文が入口。[T-0036](T-0036-situational-skills.md) と同じ扱い）
- レビュー役（`.claude/agents/reviewer.md`）の観点を足すこと
- eslint に React の規則（`eslint-plugin-react-hooks` など）を入れること
- まだない画面（T-0020〜T-0025）の分を先回りして作ること
- 直すと設計書を変えることになる指摘を直すこと（下書きにして作業者に戻す）

## 完了条件

- [ ] （レビュー）スキルの説明文に、読む場面が書いてある
- [ ] （レビュー）スキルの規則が、web の構造と食い違わない。Next.js、SSR、SWR を前提にした規則が残っていない
- [ ] （レビュー）スキルに、取り込み元と許諾の表示がある
- [ ] （レビュー）既存の web の見直しの指摘が、直した、直さない理由、下書きのどれかに仕分けてある

## メモ

前提: なし。T-0020 より先にやる（作業者、2026-12-11）。

[vercel/vercel-plugin の react-best-practices](https://github.com/vercel/vercel-plugin/tree/main/skills/react-best-practices)（Apache-2.0）は、vercel-labs/agent-skills の版を写したものだと SKILL.md に書いてある。取り込み元には写しではなく元の vercel-labs/agent-skills を使う。
