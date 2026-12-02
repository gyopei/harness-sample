import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

const specUrl = new URL("../openapi.yml", import.meta.url);

describe("openapi.yml", () => {
  it("OpenAPI 3.x として読み込め、操作が1つ以上ある", async () => {
    const spec = parse(await readFile(specUrl, "utf8"));

    expect(spec.openapi).toMatch(/^3\./);
    expect(Object.keys(spec.paths ?? {}).length).toBeGreaterThan(0);
  });
});
