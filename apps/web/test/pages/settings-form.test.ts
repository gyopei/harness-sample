import { describe, expect, it } from "vitest";
import { updateUserRequest } from "../../src/pages/settings-form.ts";

describe("updateUserRequest", () => {
  it("入力したユーザー名と bio をそのまま送る", () => {
    expect(updateUserRequest({ username: "alice", bio: "hello" })).toEqual({
      user: { username: "alice", bio: "hello" },
    });
  });

  it("bio の前後の空白と改行は削らずに送る", () => {
    expect(updateUserRequest({ username: "alice", bio: "  hi\n" })).toEqual({
      user: { username: "alice", bio: "  hi\n" },
    });
  });

  it("bio が空なら null を送って消す", () => {
    expect(updateUserRequest({ username: "alice", bio: "" })).toEqual({
      user: { username: "alice", bio: null },
    });
  });

  it("bio が空白だけなら null を送って消す", () => {
    expect(updateUserRequest({ username: "alice", bio: " \n\t" })).toEqual({
      user: { username: "alice", bio: null },
    });
  });
});
