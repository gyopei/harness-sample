// @ts-nocheck
import type * as __TypedOpenapi from "./openapi.types.js";

  import { z } from "zod";

// <Schemas>
export type User = __TypedOpenapi.Schemas.User;
export const User = z.object({ email: z.email(), username: z.string(), bio: z.string().nullable() }).catchall(z.unknown());

export type UpdateUser = __TypedOpenapi.Schemas.UpdateUser;
export const UpdateUser = z.object({ username: z.string().max(50), bio: z.string().max(1000).nullable() }).partial().catchall(z.unknown());

export type Profile = __TypedOpenapi.Schemas.Profile;
export const Profile = z.object({ username: z.string(), bio: z.string().nullable(), following: z.boolean() }).catchall(z.unknown());

export type Article = __TypedOpenapi.Schemas.Article;
export const Article = z.object({ slug: z.string(), title: z.string(), description: z.string(), body: z.string(), tagList: z.array(z.string()), createdAt: z.iso.datetime(), updatedAt: z.iso.datetime(), favorited: z.boolean(), favoritesCount: z.number().int(), author: Profile }).catchall(z.unknown());

export type NewArticle = __TypedOpenapi.Schemas.NewArticle;
export const NewArticle = z.object({ title: z.string().max(200), description: z.string().max(500), body: z.string().max(100000), tagList: z.array(z.string().max(50)).max(10).optional() }).catchall(z.unknown());

export type UpdateArticle = __TypedOpenapi.Schemas.UpdateArticle;
export const UpdateArticle = z.object({ title: z.string().max(200), description: z.string().max(500), body: z.string().max(100000), tagList: z.array(z.string().max(50)).max(10) }).partial().catchall(z.unknown());

export type Comment = __TypedOpenapi.Schemas.Comment;
export const Comment = z.object({ id: z.number().int(), createdAt: z.iso.datetime(), updatedAt: z.iso.datetime(), body: z.string(), author: Profile }).catchall(z.unknown());

export type NewComment = __TypedOpenapi.Schemas.NewComment;
export const NewComment = z.object({ body: z.string().max(10000) }).catchall(z.unknown());

export type GenericErrorModel = __TypedOpenapi.Schemas.GenericErrorModel;
export const GenericErrorModel = z.object({ errors: z.record(z.string(), z.array(z.string())) }).catchall(z.unknown());

// </Schemas>

// <Endpoints>
export type get_StartLogin = __TypedOpenapi.Endpoints.get_StartLogin;
export const get_StartLogin = {
  method: z.literal("GET"),
  path: z.literal("/auth/login"),
  requestFormat: z.literal("json"),
  responseFormat: z.literal("json"),
  parameters: z.never(),
  responses: { 302: z.unknown() },
  responseHeaders: { 302: z.strictObject({ Location: z.string(), "Set-Cookie": z.string() }) },
};

export type get_CompleteLogin = __TypedOpenapi.Endpoints.get_CompleteLogin;
export const get_CompleteLogin = {
  method: z.literal("GET"),
  path: z.literal("/auth/callback"),
  requestFormat: z.literal("json"),
  responseFormat: z.literal("json"),
  parameters: { query: z.strictObject({ code: z.string().optional(), state: z.string(), error: z.string().optional() }) },
  responses: { 302: z.unknown() },
  responseHeaders: { 302: z.strictObject({ Location: z.string(), "Set-Cookie": z.string() }) },
};

export type post_Logout = __TypedOpenapi.Endpoints.post_Logout;
export const post_Logout = {
  method: z.literal("POST"),
  path: z.literal("/auth/logout"),
  requestFormat: z.literal("json"),
  responseFormat: z.literal("json"),
  parameters: z.never(),
  responses: { 200: z.object({ logoutUrl: z.url() }).catchall(z.unknown()), 401: GenericErrorModel, 403: GenericErrorModel },
  responseHeaders: { 200: z.strictObject({ "Set-Cookie": z.string() }), 401: z.strictObject({ "Set-Cookie": z.string() }) },
};

export type get_GetCurrentUser = __TypedOpenapi.Endpoints.get_GetCurrentUser;
export const get_GetCurrentUser = {
  method: z.literal("GET"),
  path: z.literal("/user"),
  requestFormat: z.literal("json"),
  responseFormat: z.literal("json"),
  parameters: z.never(),
  responses: { 200: z.object({ user: User }).catchall(z.unknown()), 401: GenericErrorModel, 422: GenericErrorModel },
  responseHeaders: { 401: z.strictObject({ "Set-Cookie": z.string() }) },
};

export type put_UpdateCurrentUser = __TypedOpenapi.Endpoints.put_UpdateCurrentUser;
export const put_UpdateCurrentUser = {
  method: z.literal("PUT"),
  path: z.literal("/user"),
  requestFormat: z.literal("json"),
  responseFormat: z.literal("json"),
  parameters: { body: z.object({ user: UpdateUser }).catchall(z.unknown()) },
  responses: { 200: z.object({ user: User }).catchall(z.unknown()), 401: GenericErrorModel, 403: GenericErrorModel, 409: GenericErrorModel, 422: GenericErrorModel },
  responseHeaders: { 401: z.strictObject({ "Set-Cookie": z.string() }) },
};

export type get_GetProfileByUsername = __TypedOpenapi.Endpoints.get_GetProfileByUsername;
export const get_GetProfileByUsername = {
  method: z.literal("GET"),
  path: z.literal("/profiles/{username}"),
  requestFormat: z.literal("json"),
  responseFormat: z.literal("json"),
  parameters: { path: z.strictObject({ username: z.string() }) },
  responses: { 200: z.object({ profile: Profile }).catchall(z.unknown()), 401: GenericErrorModel, 404: GenericErrorModel, 422: GenericErrorModel },
  responseHeaders: { 401: z.strictObject({ "Set-Cookie": z.string() }) },
};

export type post_FollowUserByUsername = __TypedOpenapi.Endpoints.post_FollowUserByUsername;
export const post_FollowUserByUsername = {
  method: z.literal("POST"),
  path: z.literal("/profiles/{username}/follow"),
  requestFormat: z.literal("json"),
  responseFormat: z.literal("json"),
  parameters: { path: z.strictObject({ username: z.string() }) },
  responses: { 200: z.object({ profile: Profile }).catchall(z.unknown()), 401: GenericErrorModel, 403: GenericErrorModel, 404: GenericErrorModel, 422: GenericErrorModel },
  responseHeaders: { 401: z.strictObject({ "Set-Cookie": z.string() }) },
};

export type delete_UnfollowUserByUsername = __TypedOpenapi.Endpoints.delete_UnfollowUserByUsername;
export const delete_UnfollowUserByUsername = {
  method: z.literal("DELETE"),
  path: z.literal("/profiles/{username}/follow"),
  requestFormat: z.literal("json"),
  responseFormat: z.literal("json"),
  parameters: { path: z.strictObject({ username: z.string() }) },
  responses: { 200: z.object({ profile: Profile }).catchall(z.unknown()), 401: GenericErrorModel, 403: GenericErrorModel, 404: GenericErrorModel, 422: GenericErrorModel },
  responseHeaders: { 401: z.strictObject({ "Set-Cookie": z.string() }) },
};

export type get_GetArticlesFeed = __TypedOpenapi.Endpoints.get_GetArticlesFeed;
export const get_GetArticlesFeed = {
  method: z.literal("GET"),
  path: z.literal("/articles/feed"),
  requestFormat: z.literal("json"),
  responseFormat: z.literal("json"),
  parameters: { query: z.strictObject({ offset: z.coerce.number().int().min(0), limit: z.coerce.number().int().min(1).default(20) }).partial().optional() },
  responses: { 200: z.object({ articles: z.array(z.object({ slug: z.string(), title: z.string(), description: z.string(), tagList: z.array(z.string()), createdAt: z.iso.datetime(), updatedAt: z.iso.datetime(), favorited: z.boolean(), favoritesCount: z.number().int(), author: Profile }).catchall(z.unknown())), articlesCount: z.number().int() }).catchall(z.unknown()), 401: GenericErrorModel, 422: GenericErrorModel },
  responseHeaders: { 401: z.strictObject({ "Set-Cookie": z.string() }) },
};

export type get_GetArticles = __TypedOpenapi.Endpoints.get_GetArticles;
export const get_GetArticles = {
  method: z.literal("GET"),
  path: z.literal("/articles"),
  requestFormat: z.literal("json"),
  responseFormat: z.literal("json"),
  parameters: { query: z.strictObject({ tag: z.string(), author: z.string(), favorited: z.string(), offset: z.coerce.number().int().min(0), limit: z.coerce.number().int().min(1).default(20) }).partial().optional() },
  responses: { 200: z.object({ articles: z.array(z.object({ slug: z.string(), title: z.string(), description: z.string(), tagList: z.array(z.string()), createdAt: z.iso.datetime(), updatedAt: z.iso.datetime(), favorited: z.boolean(), favoritesCount: z.number().int(), author: Profile }).catchall(z.unknown())), articlesCount: z.number().int() }).catchall(z.unknown()), 401: GenericErrorModel, 422: GenericErrorModel },
  responseHeaders: { 401: z.strictObject({ "Set-Cookie": z.string() }) },
};

export type post_CreateArticle = __TypedOpenapi.Endpoints.post_CreateArticle;
export const post_CreateArticle = {
  method: z.literal("POST"),
  path: z.literal("/articles"),
  requestFormat: z.literal("json"),
  responseFormat: z.literal("json"),
  parameters: { body: z.object({ article: NewArticle }).catchall(z.unknown()) },
  responses: { 201: z.object({ article: Article }).catchall(z.unknown()), 401: GenericErrorModel, 403: GenericErrorModel, 422: GenericErrorModel },
  responseHeaders: { 401: z.strictObject({ "Set-Cookie": z.string() }) },
};

export type get_GetArticle = __TypedOpenapi.Endpoints.get_GetArticle;
export const get_GetArticle = {
  method: z.literal("GET"),
  path: z.literal("/articles/{slug}"),
  requestFormat: z.literal("json"),
  responseFormat: z.literal("json"),
  parameters: { path: z.strictObject({ slug: z.string() }) },
  responses: { 200: z.object({ article: Article }).catchall(z.unknown()), 401: GenericErrorModel, 404: GenericErrorModel, 422: GenericErrorModel },
  responseHeaders: { 401: z.strictObject({ "Set-Cookie": z.string() }) },
};

export type put_UpdateArticle = __TypedOpenapi.Endpoints.put_UpdateArticle;
export const put_UpdateArticle = {
  method: z.literal("PUT"),
  path: z.literal("/articles/{slug}"),
  requestFormat: z.literal("json"),
  responseFormat: z.literal("json"),
  parameters: { path: z.strictObject({ slug: z.string() }), body: z.object({ article: UpdateArticle }).catchall(z.unknown()) },
  responses: { 200: z.object({ article: Article }).catchall(z.unknown()), 401: GenericErrorModel, 403: GenericErrorModel, 404: GenericErrorModel, 422: GenericErrorModel },
  responseHeaders: { 401: z.strictObject({ "Set-Cookie": z.string() }) },
};

export type delete_DeleteArticle = __TypedOpenapi.Endpoints.delete_DeleteArticle;
export const delete_DeleteArticle = {
  method: z.literal("DELETE"),
  path: z.literal("/articles/{slug}"),
  requestFormat: z.literal("json"),
  responseFormat: z.literal("json"),
  parameters: { path: z.strictObject({ slug: z.string() }) },
  responses: { 204: z.unknown(), 401: GenericErrorModel, 403: GenericErrorModel, 404: GenericErrorModel, 422: GenericErrorModel },
  responseHeaders: { 401: z.strictObject({ "Set-Cookie": z.string() }) },
};

export type get_GetArticleComments = __TypedOpenapi.Endpoints.get_GetArticleComments;
export const get_GetArticleComments = {
  method: z.literal("GET"),
  path: z.literal("/articles/{slug}/comments"),
  requestFormat: z.literal("json"),
  responseFormat: z.literal("json"),
  parameters: { path: z.strictObject({ slug: z.string() }) },
  responses: { 200: z.object({ comments: z.array(Comment) }).catchall(z.unknown()), 401: GenericErrorModel, 404: GenericErrorModel, 422: GenericErrorModel },
  responseHeaders: { 401: z.strictObject({ "Set-Cookie": z.string() }) },
};

export type post_CreateArticleComment = __TypedOpenapi.Endpoints.post_CreateArticleComment;
export const post_CreateArticleComment = {
  method: z.literal("POST"),
  path: z.literal("/articles/{slug}/comments"),
  requestFormat: z.literal("json"),
  responseFormat: z.literal("json"),
  parameters: { path: z.strictObject({ slug: z.string() }), body: z.object({ comment: NewComment }).catchall(z.unknown()) },
  responses: { 201: z.object({ comment: Comment }).catchall(z.unknown()), 401: GenericErrorModel, 403: GenericErrorModel, 404: GenericErrorModel, 422: GenericErrorModel },
  responseHeaders: { 401: z.strictObject({ "Set-Cookie": z.string() }) },
};

export type delete_DeleteArticleComment = __TypedOpenapi.Endpoints.delete_DeleteArticleComment;
export const delete_DeleteArticleComment = {
  method: z.literal("DELETE"),
  path: z.literal("/articles/{slug}/comments/{id}"),
  requestFormat: z.literal("json"),
  responseFormat: z.literal("json"),
  parameters: { path: z.strictObject({ slug: z.string(), id: z.coerce.number().int() }) },
  responses: { 204: z.unknown(), 401: GenericErrorModel, 403: GenericErrorModel, 404: GenericErrorModel, 422: GenericErrorModel },
  responseHeaders: { 401: z.strictObject({ "Set-Cookie": z.string() }) },
};

export type post_CreateArticleFavorite = __TypedOpenapi.Endpoints.post_CreateArticleFavorite;
export const post_CreateArticleFavorite = {
  method: z.literal("POST"),
  path: z.literal("/articles/{slug}/favorite"),
  requestFormat: z.literal("json"),
  responseFormat: z.literal("json"),
  parameters: { path: z.strictObject({ slug: z.string() }) },
  responses: { 200: z.object({ article: Article }).catchall(z.unknown()), 401: GenericErrorModel, 403: GenericErrorModel, 404: GenericErrorModel, 422: GenericErrorModel },
  responseHeaders: { 401: z.strictObject({ "Set-Cookie": z.string() }) },
};

export type delete_DeleteArticleFavorite = __TypedOpenapi.Endpoints.delete_DeleteArticleFavorite;
export const delete_DeleteArticleFavorite = {
  method: z.literal("DELETE"),
  path: z.literal("/articles/{slug}/favorite"),
  requestFormat: z.literal("json"),
  responseFormat: z.literal("json"),
  parameters: { path: z.strictObject({ slug: z.string() }) },
  responses: { 200: z.object({ article: Article }).catchall(z.unknown()), 401: GenericErrorModel, 403: GenericErrorModel, 404: GenericErrorModel, 422: GenericErrorModel },
  responseHeaders: { 401: z.strictObject({ "Set-Cookie": z.string() }) },
};

export type get_GetTags = __TypedOpenapi.Endpoints.get_GetTags;
export const get_GetTags = {
  method: z.literal("GET"),
  path: z.literal("/tags"),
  requestFormat: z.literal("json"),
  responseFormat: z.literal("json"),
  parameters: z.never(),
  responses: { 200: z.object({ tags: z.array(z.string()) }).catchall(z.unknown()), 422: GenericErrorModel },
};

// </Endpoints>

  
     // <EndpointByMethod>
     export const EndpointByMethod = {
     get: {
           "/auth/login": get_StartLogin,
"/auth/callback": get_CompleteLogin,
"/user": get_GetCurrentUser,
"/profiles/{username}": get_GetProfileByUsername,
"/articles/feed": get_GetArticlesFeed,
"/articles": get_GetArticles,
"/articles/{slug}": get_GetArticle,
"/articles/{slug}/comments": get_GetArticleComments,
"/tags": get_GetTags
         },
post: {
           "/auth/logout": post_Logout,
"/profiles/{username}/follow": post_FollowUserByUsername,
"/articles": post_CreateArticle,
"/articles/{slug}/comments": post_CreateArticleComment,
"/articles/{slug}/favorite": post_CreateArticleFavorite
         },
put: {
           "/user": put_UpdateCurrentUser,
"/articles/{slug}": put_UpdateArticle
         },
delete: {
           "/profiles/{username}/follow": delete_UnfollowUserByUsername,
"/articles/{slug}": delete_DeleteArticle,
"/articles/{slug}/comments/{id}": delete_DeleteArticleComment,
"/articles/{slug}/favorite": delete_DeleteArticleFavorite
         }
     } satisfies { [M in keyof __TypedOpenapi.EndpointByMethod]: { [P in keyof __TypedOpenapi.EndpointByMethod[M]]: unknown } }
     export type EndpointByMethod = __TypedOpenapi.EndpointByMethod;
     // </EndpointByMethod>
     

    // <EndpointByMethod.Shorthands>
    export type GetEndpoints = EndpointByMethod["get"]
export type PostEndpoints = EndpointByMethod["post"]
export type PutEndpoints = EndpointByMethod["put"]
export type DeleteEndpoints = EndpointByMethod["delete"]
    // </EndpointByMethod.Shorthands>
    
  
  