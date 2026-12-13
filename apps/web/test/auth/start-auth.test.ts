import { beforeEach, expect, it, vi } from "vitest";
import { ApiError } from "../../src/api/client/api-fetch.ts";
import { getCurrentUser } from "../../src/api/client/generated/endpoints.ts";
import { startAuth } from "../../src/auth/auth.tsx";

vi.mock("../../src/api/client/generated/endpoints.ts", () => ({
  getCurrentUser: vi.fn(),
}));

const fetchUser = vi.mocked(getCurrentUser);

beforeEach(() => {
  fetchUser.mockReset();
});

it("200 で user があれば authenticated", async () => {
  const user = { username: "alice", email: "a@example.com", bio: null };
  fetchUser.mockResolvedValue({ user } as never);

  expect(await startAuth()).toEqual({ state: "authenticated", user });
});

it("200 でも user のない本文なら unavailable", async () => {
  fetchUser.mockResolvedValue({} as never);

  expect(await startAuth()).toEqual({ state: "unavailable", user: null });
});

it("API のエラーなら、エラーの種類で決める", async () => {
  fetchUser.mockRejectedValue(new ApiError({ kind: "unauthorized" }));

  expect(await startAuth()).toEqual({ state: "unauthenticated", user: null });
});
