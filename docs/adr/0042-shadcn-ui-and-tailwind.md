# ADR-0042 web の見た目は shadcn/ui と Tailwind CSS で作る

- 状態: Accepted
- 日付: 2026-12-23
- [ADR-0010](0010-spa-stack.md) の「見た目は取り込んだ `styles.css` を土台にし、CSS フレームワークは入れない」を変える

## 背景

web の画面は、ボタンや入力欄を CSS クラス付きの HTML で直接書いている。見た目は1つの `styles.css`（1526行）にあり、画面とはクラス名の文字列だけでつながっている。汎用の部品がないので、見た目を直すと複数の画面に手が入る。

選ぶときの条件は、CSP をスクリプトもスタイルも `'self'` に限っていること（[XSS 対策](../concepts/xss.md)）と、SPA を静的ファイルとして配信すること（[ADR-0010](0010-spa-stack.md)）。実行時に `<style>` を差し込む部品は、この CSP で止まる。応答ごとに変わる nonce で許す方法は、静的な配信では使えない。

## 決定

- 部品は shadcn/ui、見た目は Tailwind CSS で作る。shadcn/ui は部品のコードをリポジトリに取り込む方式で、Tailwind CSS はビルドのときに CSS のファイルを作る。
- shadcn/ui は Base UI 版を使う。shadcn/ui の既定で（[Changelog](https://ui.shadcn.com/docs/changelog)、2026年7月）、`<style>` を差し込む部品では、それを止める設定がある（[CSP Provider](https://base-ui.com/react/utils/csp-provider)）。
- 見た目は shadcn/ui の標準に寄せ、緑のブランド色は残す。
- 部品は、画面で必要になったときに、その部品だけを足す。本家の修正は、必要なときに手で取り込む。
- ブロックの分け方は変えない。取り込んだ汎用の部品は `components/ui` に置き、大きい画面は `pages/<画面>/` に分ける。
- `app` から `components` への依存を許す。`app` に置くヘッダーも共通の部品を使う。`components` はどのブロックにも依存しないので、循環は起きない。
- フォームのライブラリを入れない決定（[ADR-0010](0010-spa-stack.md)）は保つ。

## 検討した案

- **今の `styles.css` のまま、部品に分ける**: 依存は増えない。ただ、部品の見た目と、キーボードや支援技術での操作を、すべて自分たちで作って保守することになる。
- **MUI**: 部品がそろっている。Emotion が実行時に `<style>` を差し込むので、静的な配信では `style-src` に `'unsafe-inline'` が要る（[Content Security Policy](https://mui.com/material-ui/guides/content-security-policy.md)）。
- **Mantine**: 部品がそろっている。これも `<style>` を生成し、CSP の下では nonce を渡す作りになっている（[MantineProvider](https://mantine.dev/theming/mantine-provider/) の `getStyleNonce`）。
- **Base UI だけを使う**: 操作の振る舞いだけが手に入り、見た目はすべて自分たちで書く。shadcn/ui は、同じ Base UI に見た目を付けたもの。
- **`features` を機能別のフォルダに分ける**: 今回の問題は汎用の部品がないことで、`features` の分け方では解けない。載せ替えと同時に動かすと、差分も大きくなる。

## 影響

- これから実装する決定（[web の構造](../architecture/web.md#実装までの決定事項)、[画面設計](../architecture/screens.md#実装までの決定事項)）。
- 技術の選定（[概要](../overview.md#技術の選定)）。
