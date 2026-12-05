/**
 * Partytime drops a `podcast:metaBoost` URL that is plain HTTP unless the caller allows it. A local
 * MetaBoost API listens on `http://localhost`, so local development opts in with
 * `PARSER_ALLOW_INSECURE_HTTP_METABOOST=true`. Production never allows it.
 */
export const resolveAllowInsecureHttpMetaboost = (env: NodeJS.ProcessEnv = process.env): boolean =>
  env.NODE_ENV !== 'production' && env.PARSER_ALLOW_INSECURE_HTTP_METABOOST === 'true';
