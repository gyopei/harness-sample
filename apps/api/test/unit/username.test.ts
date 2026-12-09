import { describe, expect, it } from "vitest";
import {
  usernameFromRandom,
  usernameRandomBytes,
} from "../../src/modules/auth/domain/username.ts";

describe("usernameFromRandom", () => {
  it("user- と、乱数から作った英小文字と数字の8文字にする", () => {
    const random = Uint8Array.from(
      { length: usernameRandomBytes },
      (_, i) => i,
    );

    expect(usernameFromRandom(random)).toMatch(/^user-[a-z0-9]{8}$/);
  });

  it("乱数の各バイトから、同じ位置の1文字を作る", () => {
    const random = Uint8Array.from([0, 1, 2, 3, 4, 5, 6, 7]);

    expect(usernameFromRandom(random)).toBe("user-abcdefgh");
  });

  it("乱数が同じなら同じ名前、違えば違う名前にする", () => {
    const a = new Uint8Array(usernameRandomBytes).fill(1);
    const b = new Uint8Array(usernameRandomBytes).fill(2);

    expect(usernameFromRandom(a)).toBe(usernameFromRandom(a.slice()));
    expect(usernameFromRandom(a)).not.toBe(usernameFromRandom(b));
  });

  it("どのバイトの値も、英小文字と数字のどれかにする", () => {
    for (let byte = 0; byte < 256; byte++) {
      const random = new Uint8Array(usernameRandomBytes).fill(byte);

      expect(usernameFromRandom(random)).toMatch(/^user-[a-z0-9]{8}$/);
    }
  });

  it("乱数の長さが違えば失敗する", () => {
    expect(() =>
      usernameFromRandom(new Uint8Array(usernameRandomBytes - 1)),
    ).toThrow();
  });
});
