/** API のエラーの種類。画面は kind で振る舞いを分ける。 */
export type ApiErrorDetail =
  | {
      kind: "invalid";
      status: 409 | 422;
      /** 項目名ごとのメッセージ。フォームに「項目名 メッセージ」の形で並べる。 */
      errors: Record<string, string[]>;
    }
  | { kind: "unauthorized" }
  | { kind: "forbidden" }
  | { kind: "not-found" }
  | { kind: "server"; status: number }
  /** 空の本文、JSON として読めない本文、OpenAPI にないステータスや形 */
  | { kind: "bad-response"; status: number }
  | { kind: "network" };

/** API の呼び出しの失敗。生成した関数はどれも、失敗するとこれを投げる。 */
export class ApiError extends Error {
  readonly detail: ApiErrorDetail;

  constructor(detail: ApiErrorDetail) {
    super(
      "status" in detail
        ? `API error: ${detail.kind} (${detail.status})`
        : `API error: ${detail.kind}`,
    );
    this.name = "ApiError";
    this.detail = detail;
  }
}

const statusKinds = {
  401: "unauthorized",
  403: "forbidden",
  404: "not-found",
} as const;

/**
 * OpenAPI から生成した関数が呼ぶ、fetch の差し替え口。成功の本文を返し、失敗は ApiError にして投げる。
 * POST と PUT では、本文の SHA-256 を x-amz-content-sha256 のヘッダーで送る（docs/adr/0020-function-url-oac.md）。
 */
export async function apiFetch<T>(url: string, init: RequestInit): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.method === "POST" || init.method === "PUT") {
    headers.set("x-amz-content-sha256", await sha256Hex(bodyText(init.body)));
  }

  let response: Response;
  try {
    response = await fetch(url, { ...init, headers });
  } catch {
    throw new ApiError({ kind: "network" });
  }

  const { status } = response;
  if (status === 204) {
    return undefined as T;
  }
  if (response.ok) {
    const body = await readJson(response);
    if (body === undefined) {
      throw new ApiError({ kind: "bad-response", status });
    }
    return body as T;
  }
  if (status === 409 || status === 422) {
    const errors = errorsOf(await readJson(response));
    if (errors === undefined) {
      throw new ApiError({ kind: "bad-response", status });
    }
    throw new ApiError({ kind: "invalid", status, errors });
  }
  if (status === 401 || status === 403 || status === 404) {
    throw new ApiError({ kind: statusKinds[status] });
  }
  if (status >= 500) {
    throw new ApiError({ kind: "server", status });
  }
  throw new ApiError({ kind: "bad-response", status });
}

function bodyText(body: RequestInit["body"]): string {
  if (body == null) {
    return "";
  }
  if (typeof body !== "string") {
    throw new Error("apiFetch は文字列の本文だけを送れる");
  }
  return body;
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

/** 本文を JSON として読む。空か、JSON として読めなければ undefined を返す。 */
async function readJson(response: Response): Promise<unknown> {
  let text: string;
  try {
    text = await response.text();
  } catch {
    throw new ApiError({ kind: "network" });
  }
  if (text === "") {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

function errorsOf(body: unknown): Record<string, string[]> | undefined {
  if (typeof body !== "object" || body === null || !("errors" in body)) {
    return undefined;
  }
  const { errors } = body;
  if (typeof errors !== "object" || errors === null) {
    return undefined;
  }
  const entries = Object.entries(errors);
  const valid = entries.every(
    ([, messages]) =>
      Array.isArray(messages) &&
      messages.every((message) => typeof message === "string"),
  );
  return valid
    ? (Object.fromEntries(entries) as Record<string, string[]>)
    : undefined;
}
