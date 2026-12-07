---
name: prove-it-works
description: 本物で確かめる。作業を終えたと言う前と、作業者に報告する前に読む。
---

# 本物で確かめる

- 変えたものを、本物で直接確かめる。機能を動かす、実際の値を読む、差分を見る。
- 代わりの手がかりでは、確かめたことにしない。ファイルの更新時刻、自分の報告、前に取った出力、「型が通った」は代わりの手がかりである。`just check` が通っても、変えたものを見たことにはならない。
- 確かめが落ちたら、まず確かめ方を疑う。
- 確かめをスクリプトにできるなら、する。何度でも走らせられる比較は、一度だけ見るより強い。本PJでは `just` のコマンドにする。出力は作業者が見える所に残す。

## 出どころ

[pstack](https://github.com/cursor/plugins/tree/main/pstack) の principle-prove-it-works。MIT License、Copyright (c) 2026 Lauren Tan。
