import eslintComments from "@eslint-community/eslint-plugin-eslint-comments";
import js from "@eslint/js";
import boundaries from "eslint-plugin-boundaries";
import tseslint from "typescript-eslint";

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

const webBlocks = [
  { type: "app", pattern: "src/app" },
  { type: "auth", pattern: "src/auth" },
  { type: "pages", pattern: "src/pages" },
  { type: "features", pattern: "src/features" },
  { type: "components", pattern: "src/components" },
  { type: "api-client", pattern: "src/api/client" },
];

const webArrows = {
  app: ["auth", "pages", "features"],
  auth: ["api-client"],
  pages: ["auth", "features", "components"],
  features: ["api-client", "components", "auth"],
  components: [],
  "api-client": [],
};

const webFilesOutsideApiClient = [
  "app",
  "auth",
  "pages",
  "features",
  "components",
].flatMap((block) => [
  `apps/web/src/${block}/**`,
  `apps/web/test/fixtures/*/src/${block}/**`,
]);

const webNetworkGlobals = ["fetch", "XMLHttpRequest"];

const apiDomainFiles = [
  "apps/api/src/modules/*/domain/**",
  "apps/api/test/fixtures/*/src/modules/*/domain/**",
];

export default tseslint.config(
  {
    ignores: [
      // OpenAPI から生成したもの。道具の出力のまま置く
      "packages/api-contract/src/generated/",
      "apps/web/src/api/client/generated/",
      "**/dist/",
      "**/node_modules/",
      // 層とブロックの lint のテストが使う。わざと違反を含む
      "apps/api/test/fixtures/",
      "apps/web/test/fixtures/",
      // 作業者のローカルの記録。リポジトリに入らない
      ".work/",
    ],
  },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    linterOptions: { reportUnusedDisableDirectives: "error" },
    plugins: { "@eslint-community/eslint-comments": eslintComments },
    rules: {
      "@eslint-community/eslint-comments/require-description": [
        "error",
        { ignore: ["eslint-enable"] },
      ],
    },
  },
  {
    files: ["**/*.{test,spec}.{ts,tsx}", "apps/web/e2e/**/*.ts"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "MemberExpression[property.name=/^(skip|skipIf|only|todo|fixme)$/]",
          message:
            "テストを流さないまま just check を通さない。直せないなら作業者に戻す",
        },
      ],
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
                to: { module: { source: ["hono", "@hono/**"] } },
              },
            },
            {
              from: {
                element: {
                  types: ["adapter", "http", "transaction-script", "shared"],
                },
              },
              disallow: {
                to: { module: { source: ["pg", "drizzle-orm"] } },
              },
            },
            {
              from: { element: { type: "repository" } },
              disallow: { to: { module: { source: ["pg"] } } },
            },
            {
              from: {
                element: {
                  types: [
                    "http",
                    "transaction-script",
                    "repository",
                    "db",
                    "shared",
                  ],
                },
              },
              disallow: { to: { module: { source: ["pino"] } } },
            },
          ],
        },
      ],
    },
  },
  {
    files: [
      "apps/web/src/**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}",
      "apps/web/test/fixtures/*/src/**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}",
    ],
    plugins: { boundaries },
    settings: {
      "boundaries/elements": webBlocks,
      "boundaries/include": [
        "apps/web/src/**",
        "apps/web/test/fixtures/*/src/**",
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
            ...Object.entries(webArrows).map(([from, to]) => ({
              from: { element: { type: from } },
              allow: { to: { element: { types: [from, ...to] } } },
            })),
            {
              from: { element: { types: Object.keys(webArrows) } },
              allow: { to: { module: { origin: ["external", "core"] } } },
            },
          ],
        },
      ],
      "no-restricted-syntax": [
        "error",
        ...[
          "JSXIdentifier[name='dangerouslySetInnerHTML']",
          "Identifier[name='dangerouslySetInnerHTML']",
          "Literal[value='dangerouslySetInnerHTML']",
          "TemplateElement[value.cooked='dangerouslySetInnerHTML']",
        ].map((selector) => ({
          selector,
          message: "HTML の文字列を差し込まない。XSS の入り口になる",
        })),
      ],
    },
  },
  {
    files: webFilesOutsideApiClient,
    rules: {
      "no-restricted-globals": [
        "error",
        ...webNetworkGlobals.map((name) => ({
          name,
          message: "API への通信は api/client を通す",
        })),
      ],
      "no-restricted-properties": [
        "error",
        ...["window", "globalThis", "self"].flatMap((object) =>
          webNetworkGlobals.map((property) => ({
            object,
            property,
            message: "API への通信は api/client を通す",
          })),
        ),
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
