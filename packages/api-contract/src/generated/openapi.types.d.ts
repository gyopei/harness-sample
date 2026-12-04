
  export namespace Schemas {
    // <Schemas>
  export type User = ({
  /**
   * IdP のメールアドレスの写し。一意かどうかは IdP が保証する。
   */
  email: string;
  /**
   * 大文字と小文字を区別する。初めてのログインのときに、`user-` とランダムな8文字で自動で作る。設定画面で変えられる。
   */
  username: string;
  bio: (string | null);
} & Record<string, unknown>)
/**
 * メールアドレスとパスワードは IdP で管理するので、ここでは変えられない。User の `email` は、ログインのたびに ID トークンから写す。
 */
export type UpdateUser = (Partial<{ username: string, bio: (string | null) }> & Record<string, unknown>)
export type Profile = ({ username: string, bio: (string | null), following: boolean } & Record<string, unknown>)
export type Article = ({
  /**
   * 記事の URL に使う一意の識別子。タイトルをケバブケースにしたものに、短いランダムな文字列を付ける。同じタイトルの記事でも別の slug になる。
   */
  slug: string;
  title: string;
  description: string;
  body: string;
  /**
   * 記事を作成、更新したときに指定された順序のまま返す。
   */
  tagList: Array<string>;
  createdAt: string;
  updatedAt: string;
  favorited: boolean;
  favoritesCount: number;
  author: Profile;
} & Record<string, unknown>)
export type NewArticle = ({ title: string, description: string, body: string, tagList?: Array<string> } & Record<string, unknown>)
export type UpdateArticle = (Partial<{
  title: string;
  description: string;
  body: string;
  /**
   * 指定したら、タグを丸ごと置き換える。省略したら変えない。空の配列を指定したら、タグをすべて外す。
   */
  tagList: Array<string>;
}> & Record<string, unknown>)
export type Comment = ({ id: number, createdAt: string, updatedAt: string, body: string, author: Profile } & Record<string, unknown>)
export type NewComment = ({ body: string } & Record<string, unknown>)
export type GenericErrorModel = ({ errors: Record<string, Array<string>> } & Record<string, unknown>)

    // </Schemas>
    }
  
  export namespace Endpoints {
  // <Endpoints>
  
  /**
 * OpenID Connect の認可コードフロー（PKCE 付き）を始める。ブラウザは fetch ではなく画面の遷移でここに来る。API は state、nonce、code_verifier を保存し、短命のログイン用の Cookie を設定して、IdP（AWS では Amazon Cognito、ローカルでは模擬の OIDC サーバー）へリダイレクトする。新規登録も IdP の画面で行う。
 */
export type get_StartLogin = {
      method: "GET",
      path: "/auth/login",
      requestFormat: "json",
      responseFormat: "json",
      parameters: never,
      responses: {302: unknown,
},
      responseHeaders: {302: { Location: string, "Set-Cookie": string },
},
    }
/**
 * IdP がブラウザをここへリダイレクトする。API は `state` をログイン用の Cookie と照合し、`code` をトークンと交換し、ID トークンを検証して、その `sub` と `email` だけを使う。初めてのログインならユーザーを作る（ユーザー名は意味のない名前を自動で作る。あとで変えられる）。そのあと新しいセッションを作る。トークンは保存せず、ブラウザにも渡さない。
 */
export type get_CompleteLogin = {
      method: "GET",
      path: "/auth/callback",
      requestFormat: "json",
      responseFormat: "json",
      parameters: {
            query:  { code?: string, state: string, error?: string },
        
        
        
        
          }
      responses: {302: unknown,
},
      responseHeaders: {302: { Location: string, "Set-Cookie": string },
},
    }
/**
 * 今のセッションを削除し、セッションの Cookie を失効させる。IdP のログアウトの URL を返す。SPA はその URL へ移り、IdP 側のログインの状態も終わらせる。
 */
export type post_Logout = {
      method: "POST",
      path: "/auth/logout",
      requestFormat: "json",
      responseFormat: "json",
      parameters: never,
      responses: {200: ({ logoutUrl: string } & Record<string, unknown>),
401: Schemas.GenericErrorModel,
403: Schemas.GenericErrorModel,
},
      responseHeaders: {200: { "Set-Cookie": string },
401: { "Set-Cookie": string },
},
    }
/**
 * ログインしているユーザーの情報を取得する。
 */
export type get_GetCurrentUser = {
      method: "GET",
      path: "/user",
      requestFormat: "json",
      responseFormat: "json",
      parameters: never,
      responses: {200: ({ user: Schemas.User } & Record<string, unknown>),
401: Schemas.GenericErrorModel,
422: Schemas.GenericErrorModel,
},
      responseHeaders: {401: { "Set-Cookie": string },
},
    }
/**
 * ログインしているユーザーの情報を更新する。
 */
export type put_UpdateCurrentUser = {
      method: "PUT",
      path: "/user",
      requestFormat: "json",
      responseFormat: "json",
      parameters: {
            
        
        
        
        body:  ({ user: Schemas.UpdateUser } & Record<string, unknown>),
          }
      responses: {200: ({ user: Schemas.User } & Record<string, unknown>),
401: Schemas.GenericErrorModel,
403: Schemas.GenericErrorModel,
409: Schemas.GenericErrorModel,
422: Schemas.GenericErrorModel,
},
      responseHeaders: {401: { "Set-Cookie": string },
},
    }
/**
 * ユーザーのプロフィールを取得する。認証は任意。
 */
export type get_GetProfileByUsername = {
      method: "GET",
      path: "/profiles/{username}",
      requestFormat: "json",
      responseFormat: "json",
      parameters: {
            
        path:  { username: string },
        
        
        
          }
      responses: {200: ({ profile: Schemas.Profile } & Record<string, unknown>),
401: Schemas.GenericErrorModel,
404: Schemas.GenericErrorModel,
422: Schemas.GenericErrorModel,
},
      responseHeaders: {401: { "Set-Cookie": string },
},
    }
/**
 * ユーザー名で指定したユーザーをフォローする。すでにフォローしていても、エラーにせず今の状態を返す。自分自身はフォローできず、422（`errors.profile = ["cannot follow yourself"]`）を返す。
 */
export type post_FollowUserByUsername = {
      method: "POST",
      path: "/profiles/{username}/follow",
      requestFormat: "json",
      responseFormat: "json",
      parameters: {
            
        path:  { username: string },
        
        
        
          }
      responses: {200: ({ profile: Schemas.Profile } & Record<string, unknown>),
401: Schemas.GenericErrorModel,
403: Schemas.GenericErrorModel,
404: Schemas.GenericErrorModel,
422: Schemas.GenericErrorModel,
},
      responseHeaders: {401: { "Set-Cookie": string },
},
    }
/**
 * ユーザー名で指定したユーザーのフォローを解除する。フォローしていなくても、エラーにせず今の状態を返す。
 */
export type delete_UnfollowUserByUsername = {
      method: "DELETE",
      path: "/profiles/{username}/follow",
      requestFormat: "json",
      responseFormat: "json",
      parameters: {
            
        path:  { username: string },
        
        
        
          }
      responses: {200: ({ profile: Schemas.Profile } & Record<string, unknown>),
401: Schemas.GenericErrorModel,
403: Schemas.GenericErrorModel,
404: Schemas.GenericErrorModel,
422: Schemas.GenericErrorModel,
},
      responseHeaders: {401: { "Set-Cookie": string },
},
    }
/**
 * フォローしているユーザーの記事を、新しい順に取得する。件数はクエリパラメーターで絞る。認証は必須。
 */
export type get_GetArticlesFeed = {
      method: "GET",
      path: "/articles/feed",
      requestFormat: "json",
      responseFormat: "json",
      parameters: {
            query?:  Partial<{ offset: number, limit: number }>,
        
        
        
        
          }
      responses: {200: ({ articles: Array<({ slug: string, title: string, description: string, tagList: Array<string>, createdAt: string, updatedAt: string, favorited: boolean, favoritesCount: number, author: Schemas.Profile } & Record<string, unknown>)>, articlesCount: number } & Record<string, unknown>),
401: Schemas.GenericErrorModel,
422: Schemas.GenericErrorModel,
},
      responseHeaders: {401: { "Set-Cookie": string },
},
    }
/**
 * 全ユーザーの記事を、新しい順に取得する。クエリパラメーターで絞り込む。認証は任意。
 */
export type get_GetArticles = {
      method: "GET",
      path: "/articles",
      requestFormat: "json",
      responseFormat: "json",
      parameters: {
            query?:  Partial<{ tag: string, author: string, favorited: string, offset: number, limit: number }>,
        
        
        
        
          }
      responses: {200: ({ articles: Array<({ slug: string, title: string, description: string, tagList: Array<string>, createdAt: string, updatedAt: string, favorited: boolean, favoritesCount: number, author: Schemas.Profile } & Record<string, unknown>)>, articlesCount: number } & Record<string, unknown>),
401: Schemas.GenericErrorModel,
422: Schemas.GenericErrorModel,
},
      responseHeaders: {401: { "Set-Cookie": string },
},
    }
/**
 * 記事を作成する。認証は必須。
 */
export type post_CreateArticle = {
      method: "POST",
      path: "/articles",
      requestFormat: "json",
      responseFormat: "json",
      parameters: {
            
        
        
        
        body:  ({ article: Schemas.NewArticle } & Record<string, unknown>),
          }
      responses: {201: ({ article: Schemas.Article } & Record<string, unknown>),
401: Schemas.GenericErrorModel,
403: Schemas.GenericErrorModel,
422: Schemas.GenericErrorModel,
},
      responseHeaders: {401: { "Set-Cookie": string },
},
    }
/**
 * 記事を取得する。認証は任意。
 */
export type get_GetArticle = {
      method: "GET",
      path: "/articles/{slug}",
      requestFormat: "json",
      responseFormat: "json",
      parameters: {
            
        path:  { slug: string },
        
        
        
          }
      responses: {200: ({ article: Schemas.Article } & Record<string, unknown>),
401: Schemas.GenericErrorModel,
404: Schemas.GenericErrorModel,
422: Schemas.GenericErrorModel,
},
      responseHeaders: {401: { "Set-Cookie": string },
},
    }
/**
 * 記事を更新する。認証は必須。
 */
export type put_UpdateArticle = {
      method: "PUT",
      path: "/articles/{slug}",
      requestFormat: "json",
      responseFormat: "json",
      parameters: {
            
        path:  { slug: string },
        
        
        body:  ({ article: Schemas.UpdateArticle } & Record<string, unknown>),
          }
      responses: {200: ({ article: Schemas.Article } & Record<string, unknown>),
401: Schemas.GenericErrorModel,
403: Schemas.GenericErrorModel,
404: Schemas.GenericErrorModel,
422: Schemas.GenericErrorModel,
},
      responseHeaders: {401: { "Set-Cookie": string },
},
    }
/**
 * 記事を削除する。認証は必須。
 */
export type delete_DeleteArticle = {
      method: "DELETE",
      path: "/articles/{slug}",
      requestFormat: "json",
      responseFormat: "json",
      parameters: {
            
        path:  { slug: string },
        
        
        
          }
      responses: {204: unknown,
401: Schemas.GenericErrorModel,
403: Schemas.GenericErrorModel,
404: Schemas.GenericErrorModel,
422: Schemas.GenericErrorModel,
},
      responseHeaders: {401: { "Set-Cookie": string },
},
    }
/**
 * 記事のコメントを取得する。認証は任意。
 */
export type get_GetArticleComments = {
      method: "GET",
      path: "/articles/{slug}/comments",
      requestFormat: "json",
      responseFormat: "json",
      parameters: {
            
        path:  { slug: string },
        
        
        
          }
      responses: {200: ({ comments: Array<Schemas.Comment> } & Record<string, unknown>),
401: Schemas.GenericErrorModel,
404: Schemas.GenericErrorModel,
422: Schemas.GenericErrorModel,
},
      responseHeaders: {401: { "Set-Cookie": string },
},
    }
/**
 * 記事にコメントを投稿する。認証は必須。
 */
export type post_CreateArticleComment = {
      method: "POST",
      path: "/articles/{slug}/comments",
      requestFormat: "json",
      responseFormat: "json",
      parameters: {
            
        path:  { slug: string },
        
        
        body:  ({ comment: Schemas.NewComment } & Record<string, unknown>),
          }
      responses: {201: ({ comment: Schemas.Comment } & Record<string, unknown>),
401: Schemas.GenericErrorModel,
403: Schemas.GenericErrorModel,
404: Schemas.GenericErrorModel,
422: Schemas.GenericErrorModel,
},
      responseHeaders: {401: { "Set-Cookie": string },
},
    }
/**
 * 記事のコメントを削除する。認証は必須。
 */
export type delete_DeleteArticleComment = {
      method: "DELETE",
      path: "/articles/{slug}/comments/{id}",
      requestFormat: "json",
      responseFormat: "json",
      parameters: {
            
        path:  { slug: string, id: number },
        
        
        
          }
      responses: {204: unknown,
401: Schemas.GenericErrorModel,
403: Schemas.GenericErrorModel,
404: Schemas.GenericErrorModel,
422: Schemas.GenericErrorModel,
},
      responseHeaders: {401: { "Set-Cookie": string },
},
    }
/**
 * 記事をお気に入りにする。認証は必須。すでにお気に入りにしていても、エラーにせず今の状態を返す。
 */
export type post_CreateArticleFavorite = {
      method: "POST",
      path: "/articles/{slug}/favorite",
      requestFormat: "json",
      responseFormat: "json",
      parameters: {
            
        path:  { slug: string },
        
        
        
          }
      responses: {200: ({ article: Schemas.Article } & Record<string, unknown>),
401: Schemas.GenericErrorModel,
403: Schemas.GenericErrorModel,
404: Schemas.GenericErrorModel,
422: Schemas.GenericErrorModel,
},
      responseHeaders: {401: { "Set-Cookie": string },
},
    }
/**
 * 記事のお気に入りを解除する。認証は必須。お気に入りにしていなくても、エラーにせず今の状態を返す。
 */
export type delete_DeleteArticleFavorite = {
      method: "DELETE",
      path: "/articles/{slug}/favorite",
      requestFormat: "json",
      responseFormat: "json",
      parameters: {
            
        path:  { slug: string },
        
        
        
          }
      responses: {200: ({ article: Schemas.Article } & Record<string, unknown>),
401: Schemas.GenericErrorModel,
403: Schemas.GenericErrorModel,
404: Schemas.GenericErrorModel,
422: Schemas.GenericErrorModel,
},
      responseHeaders: {401: { "Set-Cookie": string },
},
    }
/**
 * タグ一覧を取得する。認証は不要。1件以上の記事で使われているタグをすべて、使われている記事の数が多い順に返す。件数は絞らない。絞ると、作ったばかりのタグが一覧に出ないことがあるため。画面に出す件数は SPA の側で絞る。
 */
export type get_GetTags = {
      method: "GET",
      path: "/tags",
      requestFormat: "json",
      responseFormat: "json",
      parameters: never,
      responses: {200: ({ tags: Array<string> } & Record<string, unknown>),
422: Schemas.GenericErrorModel,
},
      
    }

  // </Endpoints>
  }
  
  
     // <EndpointByMethod>
     export type EndpointByMethod = {
     get: {
           "/auth/login": Endpoints.get_StartLogin,
"/auth/callback": Endpoints.get_CompleteLogin,
"/user": Endpoints.get_GetCurrentUser,
"/profiles/{username}": Endpoints.get_GetProfileByUsername,
"/articles/feed": Endpoints.get_GetArticlesFeed,
"/articles": Endpoints.get_GetArticles,
"/articles/{slug}": Endpoints.get_GetArticle,
"/articles/{slug}/comments": Endpoints.get_GetArticleComments,
"/tags": Endpoints.get_GetTags
         },
post: {
           "/auth/logout": Endpoints.post_Logout,
"/profiles/{username}/follow": Endpoints.post_FollowUserByUsername,
"/articles": Endpoints.post_CreateArticle,
"/articles/{slug}/comments": Endpoints.post_CreateArticleComment,
"/articles/{slug}/favorite": Endpoints.post_CreateArticleFavorite
         },
put: {
           "/user": Endpoints.put_UpdateCurrentUser,
"/articles/{slug}": Endpoints.put_UpdateArticle
         },
delete: {
           "/profiles/{username}/follow": Endpoints.delete_UnfollowUserByUsername,
"/articles/{slug}": Endpoints.delete_DeleteArticle,
"/articles/{slug}/comments/{id}": Endpoints.delete_DeleteArticleComment,
"/articles/{slug}/favorite": Endpoints.delete_DeleteArticleFavorite
         }
     }
     
     // </EndpointByMethod>
     

    // <EndpointByMethod.Shorthands>
    export type GetEndpoints = EndpointByMethod["get"]
export type PostEndpoints = EndpointByMethod["post"]
export type PutEndpoints = EndpointByMethod["put"]
export type DeleteEndpoints = EndpointByMethod["delete"]
    // </EndpointByMethod.Shorthands>
    