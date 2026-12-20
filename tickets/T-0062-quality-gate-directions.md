---
id: T-0062
title: CI と AI の生成物の検査で守る方向を調べ、後続のチケットの不足を直す
type: docs
status: done
refs: [QS-01, QS-03]
---

# T-0062 CI と AI の生成物の検査で守る方向を調べ、後続のチケットの不足を直す

## なぜやるか

CI と CD を本格的に作る前に、静的検査の対象を見直す（作業者、2026-12-19）。`just check` は、作業の完了条件で、AI の生成物のゲートでもある。今は、機能の正しさ、構造、契約と生成物の整合、文書のリンクを見ているが、秘密の漏えい、依存、ワークフロー、検査の迂回は見ていない。方向ごとのチケット（T-0051、T-0063〜T-0067）を進める前に、守ろうとしている方向が正しいか、後続のチケットに不足や食い違いがないかを、外の枠組みと事例に当てて確かめる。

## やること

- 次の方向が、CI と AI の生成物の検査として正しいかを、外の枠組み（OWASP、OpenSSF Scorecard など）と AI 固有のリスクの事例に当てて調べる
  1. 機能の正しさ（テスト）
  2. 構造と保守性（型、lint、層とブロックの境界）
  3. 契約と生成物の整合（OpenAPI からの生成、マイグレーションの生成忘れ）
  4. 文書の整合（リンク）
  5. コードの脆弱性（T-0067）
  6. 秘密の漏えい（T-0063）
  7. 依存のサプライチェーン（T-0065）
  8. CI と CD の安全（T-0064）
  9. インフラの構成（T-0051）
  10. 検査の迂回（T-0066）
  11. 今は守らないもの（性能、アクセシビリティ、動いているアプリへの攻撃の検査）
- 後続のチケットが、次の毎回のゲート（`just check`）の基準と、調べた結果に合っているかを確かめる
  - 変更したリポジトリの中身だけで結果が決まる。外の脆弱性のデータベースのように、日々変わるものに照らさない
  - ローカルでも CI でも同じに流れる
  - リポジトリに宣言的に書ける。GitHub の画面の設定のように、リポジトリに書けないものに頼らない
  - その作業の中で、AI が直せる
- 調べた結果をこのチケットのメモに書く
- 後続のチケットに不足か食い違いがあれば、そのチケットを書き足すか直す。足りない方向があれば、`proposed` のチケットを起こす

## やらないこと

- 道具の選定と導入（T-0051、T-0063〜T-0067）
- 設計書と ADR に書くこと。方向ごとの守り方は、道具を入れるチケットで設計書に書く
- `just check` と CI で流す検査を分けること（定期実行など）。今は `just check` と CI をそろえる

## 完了条件

- [ ] （レビュー）調べた結果が、出どころとともにこのチケットのメモにある
- [ ] （レビュー）後続のチケットの不足と食い違いを、書き足すか直してある。直さなかったものは、理由がメモにある

## メモ

方向性の出どころ:

- [OWASP DevSecOps Guideline](https://owasp.org/projects/devsecops-guideline) と [OWASP DevSecOps Verification Standard](https://owasp.org/projects/devsecops-verification-standard): SAST、SCA、秘密の検出、IaC、ライセンス
- [OpenSSF Scorecard](https://scorecard.dev/): ワークフローの危険な書き方、トークンの権限、依存の固定、SAST
- AI 固有のリスク: 存在しないパッケージ名を書き、その名前で公開された悪意のあるパッケージを入れてしまう（[slopsquatting](https://www.securityweek.com/ai-hallucinations-create-a-new-software-supply-chain-threat/amp/)）。検査を弱めて通すこと（AGENTS.md の禁止）

作業者の条件: リポジトリに宣言的に書けないもの（Dependabot alerts、CodeQL の既定の設定、ブランチの保護）は避ける。ブランチの保護がないので、CI だけで回す検査はマージを止めない。止められるのは、AI の完了条件にしている `just check` だけになる。

### 調べた結果（2026-12-20）

当てた枠組みと事例:

- [OWASP Top 10 CI/CD Security Risks](https://owasp.org/www-project-top-10-ci-cd-security-risks/)（CICD-SEC-1〜10）
- [OpenSSF Scorecard の検査](https://github.com/ossf/scorecard/blob/main/docs/checks.md)
- [OWASP DSOVS](https://owasp.org/projects/devsecops-verification-standard)（CODE-002 秘密の検出、CODE-005 SCA）と [OWASP SPVS](https://github.com/owasp/www-project-secure-pipeline-verification-standard--spvs-)
- コーディングのエージェントがテストや CI の設定を変えて通す研究: [The Verification Horizon](https://arxiv.org/pdf/2606.26300)、[CATCH](https://arxiv.org/pdf/2609.39533)
- slopsquatting への備え: [pnpm の供給網の攻撃への備え](https://pnpm.io/supply-chain-security)、[pnpm 11 のリリースノート](https://pnpm.io/blog/releases/11.0)
- CI の中の AI エージェントへのプロンプトインジェクション: [PromptPwnd](https://aikido.dev/blog/promptpwnd-github-actions-ai-agents)、[Comment and Control](https://labs.cloudsecurityalliance.org/research/csa-research-note-comment-control-github-prompt-injection-20/)

読めなかったもの: OWASP Top 10 for Agentic Applications 2026 の一覧（PDF だけで、取り出せなかった）、CICD-SEC の各項目の本文（名前だけ読んだ）。

CICD-SEC との対応:

| リスク | 受け持つ方向（チケット） | 判断 |
|---|---|---|
| 1 流れの制御（ブランチの保護、レビュー） | なし | 作業者の条件で守らない |
| 2 ID とアクセス、5 パイプラインの権限、6 認証情報 | CI と CD（T-0064）、AWS の OIDC（T-0052）、ログのアカウント ID（T-0060） | 足りている |
| 3 依存の悪用 | 依存（T-0065） | AI 固有のものに不足がある（下） |
| 4 パイプラインへの注入 | CI と CD（T-0064） | 足りている |
| 7 システムの設定 | なし | GitHub の画面の設定なので守らない |
| 8 外部のサービス（action など） | CI と CD（T-0064 の action の固定）、mise.lock（T-0068） | 足りている |
| 9 成果物の完全性（署名、来歴） | なし | 成果物を使うのは自分たちの CD だけなので守らない |
| 10 ログと可視化 | インフラ（T-0052 など） | `just check` で見るものではない |

CICD-SEC の表は、各項目の名前と、後続のチケットのやることを突き合わせて判断した。各項目の本文は読んでいない。

方向 1〜4、9、11:

- 1〜4（テスト、構造、契約と生成物、リンク）は、今の `just check` で守っている。どれもリポジトリの中だけで結果が決まり、基準を満たす。セキュリティの枠組みには出てこないが、AI の生成物の正しさを見る検査なので残す
- 9（インフラ）は、OWASP DevSecOps Guideline の IaC の検査に当たる。T-0051 の cdk-nag が受け持つ
- 11（今は守らないもの）: 性能とアクセシビリティは、品質要求に合否を置いていない。動いているアプリへの攻撃の検査は、動いている環境が要り、`just check` の基準を満たさない。どれも枠組みと照らして外す理由は見つからなかった

後続のチケット:

- T-0051、T-0063、T-0064、T-0067 は、このままでよい。T-0063 は DSOVS の CODE-002 に、T-0064 は Scorecard の Dangerous-Workflow、Token-Permissions、Pinned-Dependencies（action）に当たる。T-0067 は、CodeQL を選ぶなら既定の設定ではなく CLI になる
- AI 固有のもので、方向かチケットに不足がある
  - 検査の設定を変えて通す: 研究で多いのは、テストの削除、アサーションの緩め、テストの設定の変更（対象から外す、タイムアウトやリトライを伸ばす）。テストの削除と緩めは、レビュー役がチェックポイントからの差分で見ている。検査の設定のファイル（`justfile` の `check`、ESLint、Vitest、Playwright、tsconfig、remark、prettier の設定）の変更は、T-0066 の候補にない
  - ハーネスを緩めて通す: `AGENTS.md`、`.claude/settings.json` の拒否ルールと hook、レビュー役の定義の変更は、どの方向にも入っていない
  - slopsquatting: pnpm は 11 から `minimumReleaseAge` の既定が 1440 分で、このリポジトリは pnpm 12.24.0 なので、すでに効いている。T-0065 の「明示する」は、守りを足すのではなく、既定を弱めたら差分に出るようにすることになる。依存を足した差分を人が見る仕組みは、まだない
  - エージェントへの指示の経路: 依存のスキルを入れない（`pnpm-workspace.yaml` の `permissions`）、秘密の置き場所の拒否ルール、AI レビューを CI で回さない、で守っている。方向の一覧には名前がない

### AI 固有の不足への判断（作業者と決めた）

- 検査の設定を変えて通す: 保留。テストの削除とアサーションの緩めは、レビュー役が見ている。アサーションの弱さを機械で見るなら mutation testing だが、検査の設定のファイルの変更は mutation testing では見つからない
- ハーネスを緩めて通す: `just check` では見ない。ハーネスの定期的な見直しで見る。マージのあとに見つかることになるが、まだ起きていないので、起きてからレビュー役の観点に足す
- slopsquatting: T-0065 を直した。守りの設定（`minimumReleaseAge` など）を明示し、弱めたら `just check` で落とす。足した依存が正しいパッケージかは、外のデータが要るので機械では見ず、PR の差分を人が見る。既知の脆弱性の検査は外のデータに照らすので入れない
- エージェントへの指示の経路: 新しいチケットは起こさない。方向の一覧に名前を挙げるのは、方向ごとの守り方を設計書に書くときにする

T-0066 は変えない（検査の設定のファイルを保留にしたため）。T-0051 と T-0063 も変えない。

レビューで見つけた食い違いを直した:

- T-0064: オンラインの照会が要る検査を「ローカルでも流れるようにする」選択肢は、基準の1つ目に外れるので、外すことにした
- T-0067: 入れない理由を書く先が「方向性の一覧」だった。設計書に一覧を作らないので、テストと品質ゲートに書くことにした
- T-0065: `minimumReleaseAge` を明示すると strict になる違いを、メモに足した

直さなかったもの:

- 毎回のゲートの基準は、このチケットにだけあり、T-0065 と T-0067 が参照している。基準はまだ人（作業者）が持っていて、文書にできるほど決まっていないので、設計書には移さない（作業者、2026-12-20）
- 「ハーネスの定期的な見直し」を受け持つ場所は作らない。見直しは人（作業者）がする（作業者、2026-12-20）
