import js from "@eslint/js";
import boundaries from "eslint-plugin-boundaries";
import tseslint from "typescript-eslint";

// 層の分け方: docs/adr/0017-transaction-script-with-pure-domain.md、docs/adr/0029-db-as-separate-element.md
// eslint-plugin-boundaries はパターンをパスの右側と照合するので、テストの fixtures の同じ構成にも当たる
const apiLayers = [
  { type: "adapter", pattern: "src/adapters" },
  { type: "http", pattern: ["src/http", "src/modules/*/http"] },
  {
    type: "transaction-script",
    pattern: "src/modules/*/transaction-scripts",
  },
  { type: "domain", pattern: "src/modules/*/domain" },
  { type: "repository", pattern: "src/modules/*/repositories" },
  { type: "db", pattern: "src/db" },
  { type: "shared", pattern: "src/shared" },
];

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
      // 生成物は lint しない: docs/adr/0025-orval-for-zod-and-fetch-client.md
      "packages/api-contract/src/generated/",
      "**/dist/",
      "**/node_modules/",
      // 層の lint のテストが使う。わざと違反を含む
      "apps/api/test/fixtures/",
      // 作業者のローカルの記録: docs/adr/0026-keep-ai-review-records-local.md
      ".work/",
    ],
  },
  js.configs.recommended,
  tseslint.configs.recommended,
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
            {
              from: { element: { type: "transaction-script" } },
              disallow: {
                to: { module: { source: ["hono", "hono/**", "@hono/**"] } },
              },
            },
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
          selector:
            "MemberExpression[object.name='Math']:matches([property.name='random'], [property.value='random'])",
          message: "ドメイン層では乱数に触れない。引数で受け取る",
        },
        {
          selector:
            "VariableDeclarator[init.name='Math'] > ObjectPattern > Property[key.name='random']",
          message: "ドメイン層では乱数に触れない。引数で受け取る",
        },
      ],
    },
  },
);
