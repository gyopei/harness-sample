import js from "@eslint/js";
import boundaries from "eslint-plugin-boundaries";
import tseslint from "typescript-eslint";

// api の層（docs/architecture/api.md#層）と、apps/api/src のディレクトリの対応。
// パターンは src からの相対で、パスの右側と照合する（テストの fixtures も同じ構成にしている）。
// modules/<モジュール>/ の下に、層ごとのディレクトリを置く。
const apiLayers = [
  // アダプター: 動かす場所ごとのエントリー（docs/architecture/api.md#組み立て方）
  { type: "adapter", pattern: "src/adapters" },
  // HTTP層: アプリの組み立てと middleware は src/http、モジュールのルートは modules/*/http
  { type: "http", pattern: ["src/http", "src/modules/*/http"] },
  // トランザクションスクリプト層
  {
    type: "transaction-script",
    pattern: "src/modules/*/transaction-scripts",
  },
  // ドメイン層
  { type: "domain", pattern: "src/modules/*/domain" },
  // リポジトリ層
  { type: "repository", pattern: "src/modules/*/repositories" },
  // db: テーブルの定義（スキーマ）、DB への接続、マイグレーションを流す関数
  { type: "db", pattern: "src/db" },
  // shared: 設定、共通の部品
  { type: "shared", pattern: "src/shared" },
];

// 層から層への依存で、許すもの（図の矢印。アダプターは組み立てと設定を使い、DB の接続を作って渡す）。
// 同じ層の中の依存は、すべての層で許す
const apiArrows = {
  adapter: ["http", "db", "shared"],
  http: ["transaction-script", "shared"],
  "transaction-script": ["domain", "repository", "shared"],
  domain: [],
  repository: ["db"],
  db: [],
  shared: [],
};

const apiDomainFiles = [
  "apps/api/src/modules/*/domain/**",
  "apps/api/test/fixtures/*/src/modules/*/domain/**",
];

export default tseslint.config(
  {
    ignores: [
      "spec/",
      // OpenAPI から生成したもの（just gen）
      "packages/api-contract/src/generated/",
      "**/dist/",
      "**/node_modules/",
      // 層の lint のテストが使う。わざと違反を含む
      "apps/api/test/fixtures/",
      // 作業者のローカルの記録と、取ってきた上流。リポジトリに入らない
      ".work/",
    ],
  },
  js.configs.recommended,
  tseslint.configs.recommended,
  // Claude Code のワークフロー。実行するときに、これらの関数と値が与えられる
  {
    files: [".claude/workflows/*.js"],
    languageOptions: {
      globals: {
        agent: "readonly",
        parallel: "readonly",
        pipeline: "readonly",
        phase: "readonly",
        log: "readonly",
        args: "readonly",
        budget: "readonly",
        workflow: "readonly",
      },
    },
  },
  {
    files: ["apps/api/**/*.ts"],
    plugins: { boundaries },
    settings: {
      "boundaries/elements": apiLayers,
      "boundaries/include": [
        "apps/api/src/**",
        "apps/api/test/fixtures/*/src/**",
      ],
    },
    rules: {
      "boundaries/no-unknown-files": "error",
      "boundaries/no-unknown-dependencies": "error",
      "boundaries/dependencies": [
        "error",
        {
          default: "disallow",
          checkAllOrigins: true,
          policies: [
            ...Object.entries(apiArrows).map(([from, to]) => ({
              from: { element: { type: from } },
              allow: { to: { element: { types: [from, ...to] } } },
            })),
            // 外部のパッケージと Node.js の組み込みは、ドメイン層のほかは許す
            {
              from: {
                element: {
                  types: [
                    "adapter",
                    "http",
                    "transaction-script",
                    "repository",
                    "db",
                    "shared",
                  ],
                },
              },
              allow: { to: { module: { origin: ["external", "core"] } } },
            },
            // トランザクションスクリプト層は HTTP の部品（Hono）に依存しない
            {
              from: { element: { type: "transaction-script" } },
              disallow: {
                to: { module: { source: ["hono", "hono/**", "@hono/**"] } },
              },
            },
            // HTTP層は DB に直接アクセスしない
            {
              from: { element: { type: "http" } },
              disallow: {
                to: { module: { source: ["drizzle-orm", "drizzle-orm/**"] } },
              },
            },
          ],
        },
      ],
    },
  },
  {
    // ドメイン層は時刻、乱数、HTTP に触れない。必要な値は引数で受け取る
    files: apiDomainFiles,
    rules: {
      "no-restricted-globals": [
        "error",
        {
          name: "Date",
          message: "ドメイン層では時刻に触れない。引数で受け取る",
        },
        {
          name: "crypto",
          message: "ドメイン層では乱数に触れない。引数で受け取る",
        },
        {
          name: "fetch",
          message: "ドメイン層では HTTP に触れない",
        },
        {
          // globalThis.Date のように、グローバルのオブジェクトを経由して上の禁止を抜けられるため
          name: "globalThis",
          message: "ドメイン層ではグローバルのオブジェクトに触れない",
        },
        {
          name: "global",
          message: "ドメイン層ではグローバルのオブジェクトに触れない",
        },
        {
          name: "performance",
          message: "ドメイン層では時刻に触れない。引数で受け取る",
        },
        {
          name: "process",
          message: "ドメイン層では実行環境に触れない。引数で受け取る",
        },
      ],
      "no-restricted-syntax": [
        "error",
        {
          // Math.random と Math["random"]
          selector:
            "MemberExpression[object.name='Math']:matches([property.name='random'], [property.value='random'])",
          message: "ドメイン層では乱数に触れない。引数で受け取る",
        },
        {
          // const { random } = Math
          selector:
            "VariableDeclarator[init.name='Math'] > ObjectPattern > Property[key.name='random']",
          message: "ドメイン層では乱数に触れない。引数で受け取る",
        },
      ],
    },
  },
);
