/** 入力の誤り。キーは項目名。 */
export class ValidationError extends Error {
  readonly errors: Record<string, string[]>;
  constructor(errors: Record<string, string[]>) {
    super("validation failed");
    this.errors = errors;
  }
}

/** 認証されていない。セッションがなければ "is missing"、あっても使えなければ "is invalid"。 */
export class UnauthorizedError extends Error {
  readonly reason: "is missing" | "is invalid";
  constructor(reason: "is missing" | "is invalid") {
    super(`session ${reason}`);
    this.reason = reason;
  }
}

/** 権限がない。target は対象の種類（article、comment）か、CSRF の検証なら origin。 */
export class ForbiddenError extends Error {
  readonly target: string;
  constructor(target: string) {
    super(`${target} forbidden`);
    this.target = target;
  }
}

/** 見つからない。target は対象の種類（article、profile、comment など）。 */
export class NotFoundError extends Error {
  readonly target: string;
  constructor(target: string) {
    super(`${target} not found`);
    this.target = target;
  }
}

/** 同じものがすでにある。field は項目名。 */
export class ConflictError extends Error {
  readonly field: string;
  constructor(field: string) {
    super(`${field} conflict`);
    this.field = field;
  }
}
