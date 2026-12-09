/** アプリが使うロガー。実体（pino）はアダプターが作って渡す。 */
export interface Logger {
  info(fields: Record<string, unknown>, message: string): void;
  error(fields: Record<string, unknown>, message: string): void;
}
