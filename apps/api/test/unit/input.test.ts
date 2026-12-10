import { describe, expect, it } from "vitest";
import { z } from "zod";
import { parseInput } from "../../src/http/input.ts";
import { ValidationError } from "../../src/shared/errors.ts";

const article = z.object({
  article: z.object({
    title: z.string().max(10),
    description: z.string().max(10),
    body: z.string().max(10),
    tagList: z.array(z.string().max(5)).max(2).optional(),
  }),
});

const user = z.object({
  user: z.object({
    username: z.string().max(10).optional(),
    bio: z.string().max(10).nullish(),
  }),
});

function errorsOf(fn: () => unknown): Record<string, string[]> {
  try {
    fn();
  } catch (error) {
    if (error instanceof ValidationError) return error.errors;
    throw error;
  }
  throw new Error("ValidationError が投げられなかった");
}

describe("parseInput", () => {
  it("1行の項目（title、description、username、タグ名）は前後の空白を除く", () => {
    expect(
      parseInput(article, {
        article: {
          title: "  t  ",
          description: "\td\n",
          body: "b",
          tagList: [" x "],
        },
      }),
    ).toEqual({
      article: { title: "t", description: "d", body: "b", tagList: ["x"] },
    });
    expect(parseInput(user, { user: { username: " u " } })).toEqual({
      user: { username: "u" },
    });
  });

  it("複数行の項目（body、bio）は受け取ったまま返す", () => {
    expect(
      parseInput(article, {
        article: { title: "t", description: "d", body: "  b\n" },
      }).article.body,
    ).toBe("  b\n");
    expect(parseInput(user, { user: { bio: " b\n" } }).user.bio).toBe(" b\n");
  });

  it("空白だけの文字列は、どの項目でも can't be blank にする", () => {
    expect(
      errorsOf(() =>
        parseInput(article, {
          article: { title: " ", description: "", body: "\n\t" },
        }),
      ),
    ).toEqual({
      title: ["can't be blank"],
      description: ["can't be blank"],
      body: ["can't be blank"],
    });
    expect(errorsOf(() => parseInput(user, { user: { bio: "  " } }))).toEqual({
      bio: ["can't be blank"],
    });
  });

  it("空白だけのタグ名は、キーを tagList にして can't be blank にする", () => {
    expect(
      errorsOf(() =>
        parseInput(article, {
          article: { title: "t", description: "d", body: "b", tagList: [" "] },
        }),
      ),
    ).toEqual({ tagList: ["can't be blank"] });
  });

  it("必須の項目がなければ can't be blank にする", () => {
    expect(
      errorsOf(() => parseInput(article, { article: { title: "t" } })),
    ).toEqual({
      description: ["can't be blank"],
      body: ["can't be blank"],
    });
  });

  it("最大の長さは、1行の項目では空白を除いたあとの長さで判定する", () => {
    expect(
      parseInput(article, {
        article: {
          title: `  ${"a".repeat(10)}  `,
          description: "d",
          body: "b",
        },
      }).article.title,
    ).toBe("a".repeat(10));
  });

  it("最大の長さや件数を超えれば is too long にする", () => {
    expect(
      errorsOf(() =>
        parseInput(article, {
          article: {
            title: "a".repeat(11),
            description: "d",
            body: ` ${"b".repeat(10)}`,
            tagList: ["a", "b", "c"],
          },
        }),
      ),
    ).toEqual({
      title: ["is too long"],
      body: ["is too long"],
      tagList: ["is too long"],
    });
  });

  it("数の範囲を外れれば、上でも下でも is invalid にする", () => {
    const page = z.object({ limit: z.coerce.number().int().min(1).max(20) });
    expect(errorsOf(() => parseInput(page, { limit: "21" }))).toEqual({
      limit: ["is invalid"],
    });
    expect(errorsOf(() => parseInput(page, { limit: "0" }))).toEqual({
      limit: ["is invalid"],
    });
  });

  it("型が違えば is invalid にする", () => {
    expect(
      errorsOf(() =>
        parseInput(article, {
          article: { title: 1, description: "d", body: "b" },
        }),
      ),
    ).toEqual({ title: ["is invalid"] });
  });

  it("外側のオブジェクトがなければ、そのキーで can't be blank にする", () => {
    expect(errorsOf(() => parseInput(article, {}))).toEqual({
      article: ["can't be blank"],
    });
  });
});
