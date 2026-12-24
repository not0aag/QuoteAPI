# API design

## Versioning

All business routes are mounted at `/api/v1`. Breaking changes belong in a new prefix.

## Collections

List endpoints return `{ data, meta }` with `page`, `limit`, `total`, `totalPages`, `hasNext`, `hasPrev`, and `nextCursor`. Responses also send RFC 5988 `Link` headers.

## Filters

`GET /quotes` accepts `author`, `tag`, `tagMode=and|or`, `category`, `language`, `minLength`, and `maxLength`. Tags are comma-separated.

## Search

`GET /quotes/search?q=` ranks matches in quote text and author name. Each hit includes `score` and an HTML `snippet` with `<mark>` tags. Clients that render snippets must treat them as HTML or strip the tags.

## Errors

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "…", "details": {} } }
```

| HTTP | Code               |
| ---- | ------------------ |
| 400  | `VALIDATION_ERROR` |
| 401  | `UNAUTHORIZED`     |
| 403  | `FORBIDDEN`        |
| 404  | `NOT_FOUND`        |
| 409  | `CONFLICT`         |
| 429  | `RATE_LIMITED`     |

## Caching

Read endpoints emit `ETag` and `Cache-Control`. Quote of the day is cached in memory for the configured TTL and is stable for a UTC date.
