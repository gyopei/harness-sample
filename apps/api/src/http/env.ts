/** アプリの Hono の型。middleware が置いた値を、ルートが c.get で読む。 */
export interface AppEnv {
  Variables: {
    requestId: string;
    /** ログインしているユーザーのID。セッションの Cookie がなければ null。 */
    userId: number | null;
  };
}
