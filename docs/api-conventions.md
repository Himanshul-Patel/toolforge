# ToolForge API Conventions & Design Specification

This document establishes the uniform REST API conventions for all ToolForge services. Consistent API design guarantees predictable contracts between the Spring Boot backend and the React frontend, simplifies client-side error handling, and ensures high observability and security.

---

## 1. Architectural Philosophy

ToolForge exposes two primary categories of endpoints:

1. **Stateless Tool Operations** (JSON formatting, Base64 encoding/decoding, text/JSON diffing):
   - Pure function semantics: transform or validate input and return the output.
   - Processed via `POST` requests to accommodate arbitrarily large input payloads without URL length restrictions, query encoding corruption, or unintended proxy caching.
   - Standard route pattern: `/api/v1/<tool>/<action>`.

2. **Stateful Resource Operations** (Authentication, User History, Shareable Links, API Keys):
   - Follow standard RESTful resource paradigms.
   - Standard route pattern: `/api/v1/<resources>`.

All endpoints are versioned with the `/api/v1/` prefix to allow backwards-compatible evolution of schemas and contracts over time.

---

## 2. URL & Routing Conventions

### 2.1 Route Structure

```
/api/v1/{tool|resource}[/{sub-resource|action}][/{identifier}]
```

| Scope | Pattern | Example Endpoint | HTTP Method | Description |
| :--- | :--- | :--- | :--- | :--- |
| **Foundation** | `/api/v1/health` | `/api/v1/health` | `GET` | Service liveness & component status |
| **JSON Tool** | `/api/v1/json/<action>` | `/api/v1/json/format`<br>`/api/v1/json/minify`<br>`/api/v1/json/validate` | `POST`<br>`POST`<br>`POST` | Format JSON with indentation<br>Minify JSON payload<br>Validate JSON syntax with line/col |
| **Base64 Tool** | `/api/v1/base64/<target>/<action>` | `/api/v1/base64/text/encode`<br>`/api/v1/base64/text/decode`<br>`/api/v1/base64/image/upload`<br>`/api/v1/base64/image/decode` | `POST`<br>`POST`<br>`POST`<br>`POST` | Encode UTF-8 text to Base64<br>Decode Base64 string to text<br>Upload image & return Base64 string<br>Convert Base64 to binary image preview |
| **Diff Tool** | `/api/v1/diff/<type>` | `/api/v1/diff/text`<br>`/api/v1/diff/json` | `POST`<br>`POST` | Line-by-line unified & side-by-side text diff<br>Structural semantic JSON comparison |
| **Authentication**| `/api/v1/auth/<action>` | `/api/v1/auth/register`<br>`/api/v1/auth/login`<br>`/api/v1/auth/refresh`<br>`/api/v1/auth/logout` | `POST`<br>`POST`<br>`POST`<br>`POST` | User registration<br>JWT login (access token + refresh cookie)<br>Rotate refresh token<br>Invalidate session |
| **History** | `/api/v1/history[/{id}]` | `/api/v1/history`<br>`/api/v1/history`<br>`/api/v1/history/{id}`<br>`/api/v1/history/{id}` | `GET`<br>`POST`<br>`GET`<br>`DELETE` | List user history entries<br>Save item to history<br>Get specific history item<br>Delete specific history item |
| **Shares** | `/api/v1/shares[/{slug}]` | `/api/v1/shares`<br>`/api/v1/shares`<br>`/api/v1/shares/{slug}`<br>`/api/v1/shares/{slug}` | `POST`<br>`GET`<br>`GET`<br>`DELETE` | Create persistent share link<br>List own active shares<br>Retrieve shared snippet by slug<br>Revoke active share link |
| **API Keys** | `/api/v1/keys[/{id}]` | `/api/v1/keys`<br>`/api/v1/keys`<br>`/api/v1/keys/{id}` | `POST`<br>`GET`<br>`DELETE` | Generate new API key<br>List active user API keys<br>Revoke API key |

### 2.2 Naming and Casing Standards

- **URL Paths**: `kebab-case` (lowercase words delimited by hyphens, e.g., `/api/v1/base64/text/encode`).
- **JSON Field Names**: `camelCase` (e.g., `formattedJson`, `errorLine`, `errorColumn`).
- **Query Parameters**: `camelCase` (e.g., `?indentSize=2&sortKeys=true`).
- **HTTP Header Names**: Standard `Header-Case` (e.g., `Content-Type`, `Authorization`, `X-API-Key`).
- **Error Codes & Enum Values**: `SCREAMING_SNAKE_CASE` (e.g., `INVALID_JSON_SYNTAX`, `PAYLOAD_TOO_LARGE`).

---

## 3. HTTP Methods & Status Codes

### 3.1 HTTP Method Semantics

- **`GET`**: Safe and idempotent. Used exclusively to retrieve state (e.g. system health, listing history, viewing shared links). Must never alter server state.
- **`POST`**: Non-idempotent or payload-bearing operations. Used for:
  - Stateless data transformations (format, minify, diff, encode).
  - Resource creation (registering users, saving history items, creating shares).
  - Authentication workflows (login, refresh, logout).
- **`PUT` / `PATCH`**: Idempotent resource updates (full replacement or delta modification).
- **`DELETE`**: Idempotent resource deletion or revocation (revoking a share link, deleting a history entry, revoking an API key).

### 3.2 Standard HTTP Status Codes

| Status Code | Meaning | Usage in ToolForge |
| :--- | :--- | :--- |
| **`200 OK`** | Success | Request succeeded. Response body contains the expected payload (e.g., formatted JSON, health status, diff calculation). |
| **`201 Created`** | Created | Resource successfully created (e.g., share created, user registered, history saved). Includes `Location` header when applicable. |
| **`204 No Content`** | No Content | Request succeeded, but there is no response body to return (e.g., deleting a history item, revoking a key). |
| **`400 Bad Request`** | Client Error | Malformed request, invalid syntax (e.g. unparseable JSON), or missing required fields. |
| **`401 Unauthorized`** | Authentication Required | Missing, invalid, or expired JWT bearer token or API key. |
| **`403 Forbidden`** | Permission Denied | The caller is authenticated but does not own the requested resource (e.g., attempting to delete another user's share). |
| **`404 Not Found`** | Not Found | Target endpoint or resource does not exist (e.g. invalid history ID, unknown share slug). |
| **`409 Conflict`** | Conflict | Operation conflicts with current server state (e.g., username or email already registered). |
| **`410 Gone`** | Gone | Resource previously existed but has expired or been permanently deleted (e.g., an expired share link). |
| **`413 Payload Too Large`**| Oversized Request | Request body exceeds configured payload cap (default 1 MB, or tool-specific size limit). |
| **`415 Unsupported Media Type`** | Unsupported Media | Request Content-Type unsupported or file magic bytes mismatch (e.g., non-image uploaded to image converter). |
| **`422 Unprocessable Content`** | Semantic Error | Payload is well-formed JSON but violates domain rules (e.g. invalid indentation size range). |
| **`429 Too Many Requests`** | Rate Limited | Caller exceeded allowed requests within the time window. Contains `Retry-After` header. |
| **`500 Internal Server Error`** | Server Error | Unhandled server exception. Response is sanitized to avoid leaking internal stack traces. |

---

## 4. Standard Error Response Specification

All error responses across all ToolForge endpoints **must** conform to the unified error response JSON shape defined below. No raw Spring Boot default error objects or unformatted stack traces may be emitted to the client.

### 4.1 Error JSON Schema

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "ApiErrorResponse",
  "type": "object",
  "required": ["timestamp", "status", "error", "code", "message", "path"],
  "properties": {
    "timestamp": {
      "type": "string",
      "format": "date-time",
      "description": "ISO-8601 UTC timestamp when the error occurred."
    },
    "status": {
      "type": "integer",
      "description": "HTTP status code matching the response headers."
    },
    "error": {
      "type": "string",
      "description": "Standard HTTP reason phrase."
    },
    "code": {
      "type": "string",
      "pattern": "^[A-Z0-9_]+$",
      "description": "Machine-readable, stable error identifier for programmatic client handling."
    },
    "message": {
      "type": "string",
      "description": "Human-readable summary of the error suitable for UI display."
    },
    "details": {
      "type": ["array", "null"],
      "description": "Granular error breakdown (field validation issues, line/col coordinates).",
      "items": {
        "type": "object",
        "properties": {
          "field": { "type": "string" },
          "message": { "type": "string" },
          "line": { "type": "integer" },
          "column": { "type": "integer" }
        },
        "required": ["message"]
      }
    },
    "path": {
      "type": "string",
      "description": "Request URI path that triggered the error."
    }
  }
}
```

### 4.2 Field Definitions

| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `timestamp` | `string` (ISO-8601) | **Yes** | UTC timestamp of error generation (e.g. `2026-11-13T22:30:00.000Z`). |
| `status` | `number` (integer) | **Yes** | HTTP status code mirroring the response header (e.g. `400`, `413`, `429`). |
| `error` | `string` | **Yes** | Standard HTTP status reason phrase (e.g. `"Bad Request"`, `"Payload Too Large"`). |
| `code` | `string` (`UPPER_SNAKE`) | **Yes** | Stable, machine-readable category code for frontend logic and localization. |
| `message` | `string` | **Yes** | Clear, user-friendly description of what went wrong. |
| `details` | `array` or `null` | No | Optional list of specific validation errors, coordinate pointers, or context items. |
| `path` | `string` | **Yes** | Relative URI path of the incoming request (e.g. `/api/v1/json/format`). |

### 4.3 Standard Error Codes Catalog

| Error Code | HTTP Status | Typical Cause |
| :--- | :--- | :--- |
| `INVALID_JSON_SYNTAX` | `400` | Input is not valid JSON (contains line/column syntax pointers). |
| `VALIDATION_FAILED` | `400` | Request body or query parameters failed `@Valid` validation constraints. |
| `INVALID_BASE64_PAYLOAD`| `400` | Base64 string contains illegal characters or invalid padding. |
| `UNAUTHENTICATED` | `401` | Missing or invalid `Authorization` Bearer token or `X-API-Key`. |
| `TOKEN_EXPIRED` | `401` | JWT access token expired. Refresh required. |
| `FORBIDDEN` | `403` | User does not have sufficient role or ownership of the target resource. |
| `RESOURCE_NOT_FOUND` | `404` | Requested entity (history, share, key) does not exist. |
| `USERNAME_ALREADY_EXISTS`| `409` | Registration attempted with an existing username or email. |
| `SHARE_EXPIRED` | `410` | The requested share link has passed its expiration timestamp. |
| `PAYLOAD_TOO_LARGE` | `413` | Input exceeded global or tool-specific size limit (e.g. > 1 MB). |
| `UNSUPPORTED_MEDIA_TYPE`| `415` | Magic bytes do not match expected format (e.g. PNG/JPEG/WEBP). |
| `RATE_LIMIT_EXCEEDED` | `429` | IP or API key hit rate limits. Header `Retry-After` populated. |
| `INTERNAL_SERVER_ERROR`| `500` | Unexpected backend runtime failure. Internal details hidden. |

---

## 5. Sample Error Responses

### 5.1 JSON Syntax Error with Line & Column Coordinates (400)

Returned when a user submits malformed JSON to `/api/v1/json/format`:

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json; charset=utf-8

{
  "timestamp": "2026-11-13T22:30:15.120Z",
  "status": 400,
  "error": "Bad Request",
  "code": "INVALID_JSON_SYNTAX",
  "message": "Malformed JSON payload: Unexpected character '}' at line 4, column 12.",
  "details": [
    {
      "field": "rawJson",
      "message": "Unexpected closing brace without matching opening bracket.",
      "line": 4,
      "column": 12
    }
  ],
  "path": "/api/v1/json/format"
}
```

### 5.2 Field Validation Error (400)

Returned when `@Valid` constraint validation fails on a request DTO:

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json; charset=utf-8

{
  "timestamp": "2026-11-13T22:30:22.450Z",
  "status": 400,
  "error": "Bad Request",
  "code": "VALIDATION_FAILED",
  "message": "Request validation failed with 2 errors.",
  "details": [
    {
      "field": "indentSize",
      "message": "Indent size must be between 1 and 8 spaces."
    },
    {
      "field": "rawJson",
      "message": "Input payload cannot be blank."
    }
  ],
  "path": "/api/v1/json/format"
}
```

### 5.3 Oversized Request Payload (413)

Returned when request body exceeds size limits (Issue #12 / P1-04):

```http
HTTP/1.1 413 Payload Too Large
Content-Type: application/json; charset=utf-8

{
  "timestamp": "2026-11-13T22:30:40.890Z",
  "status": 413,
  "error": "Payload Too Large",
  "code": "PAYLOAD_TOO_LARGE",
  "message": "Request payload of 2.40 MB exceeds the maximum permitted limit of 1.00 MB.",
  "details": null,
  "path": "/api/v1/json/format"
}
```

### 5.4 Magic-Byte File Type Rejection (415)

Returned when an uploaded file claimed to be an image is rejected by magic-byte inspection:

```http
HTTP/1.1 415 Unsupported Media Type
Content-Type: application/json; charset=utf-8

{
  "timestamp": "2026-11-13T22:31:05.312Z",
  "status": 415,
  "error": "Unsupported Media Type",
  "code": "UNSUPPORTED_MEDIA_TYPE",
  "message": "Uploaded file magic bytes do not match supported image formats (PNG, JPEG, GIF, WEBP).",
  "details": [
    {
      "field": "file",
      "message": "Detected signature 'application/x-executable' is not permitted."
    }
  ],
  "path": "/api/v1/base64/image/upload"
}
```

### 5.5 Expired Shareable Link (410)

Returned when attempting to access a share that has passed its expiration timestamp:

```http
HTTP/1.1 410 Gone
Content-Type: application/json; charset=utf-8

{
  "timestamp": "2026-11-13T22:31:18.005Z",
  "status": 410,
  "error": "Gone",
  "code": "SHARE_EXPIRED",
  "message": "This shared link expired on 2026-11-10T12:00:00Z and is no longer accessible.",
  "details": null,
  "path": "/api/v1/shares/xK91LmP"
}
```

### 5.6 Rate Limit Exceeded (429)

Returned when a client exceeds Bucket4j rate limits:

```http
HTTP/1.1 429 Too Many Requests
Content-Type: application/json; charset=utf-8
Retry-After: 45
X-RateLimit-Limit: 60
X-RateLimit-Remaining: 0
X-RateLimit-Reset: 1731537120

{
  "timestamp": "2026-11-13T22:31:35.800Z",
  "status": 429,
  "error": "Too Many Requests",
  "code": "RATE_LIMIT_EXCEEDED",
  "message": "API request rate limit exceeded. Please retry after 45 seconds.",
  "details": null,
  "path": "/api/v1/json/format"
}
```

### 5.7 Internal Server Error (Sanitized) (500)

Returned when an unhandled server exception occurs:

```http
HTTP/1.1 500 Internal Server Error
Content-Type: application/json; charset=utf-8

{
  "timestamp": "2026-11-13T22:32:01.002Z",
  "status": 500,
  "error": "Internal Server Error",
  "code": "INTERNAL_SERVER_ERROR",
  "message": "An unexpected error occurred while processing your request. Please try again later.",
  "details": null,
  "path": "/api/v1/diff/text"
}
```

---

## 6. Language & Framework Bindings

### 6.1 TypeScript Interface (Frontend)

To be used across frontend API clients and error boundary components:

```typescript
export interface ApiErrorDetail {
  field?: string;
  message: string;
  line?: number;
  column?: number;
  [key: string]: unknown;
}

export interface ApiErrorResponse {
  timestamp: string;
  status: number;
  error: string;
  code: string;
  message: string;
  details?: ApiErrorDetail[] | null;
  path: string;
}
```

### 6.2 Java Records (Backend)

To be implemented in Spring Boot (`@RestControllerAdvice` in Issue #12 / P1-04):

```java
package com.toolforge.api.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.Instant;
import java.util.List;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record ApiErrorResponse(
    Instant timestamp,
    int status,
    String error,
    String code,
    String message,
    List<ApiErrorDetail> details,
    String path
) {
    public static ApiErrorResponse of(
        int status,
        String error,
        String code,
        String message,
        String path
    ) {
        return new ApiErrorResponse(Instant.now(), status, error, code, message, null, path);
    }

    public static ApiErrorResponse of(
        int status,
        String error,
        String code,
        String message,
        List<ApiErrorDetail> details,
        String path
    ) {
        return new ApiErrorResponse(Instant.now(), status, error, code, message, details, path);
    }
}
```

```java
package com.toolforge.api.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record ApiErrorDetail(
    String field,
    String message,
    Integer line,
    Integer column
) {
    public ApiErrorDetail(String field, String message) {
        this(field, message, null, null);
    }

    public ApiErrorDetail(String message, Integer line, Integer column) {
        this(null, message, line, column);
    }
}
```

---

## 7. Versioning and Deprecation Strategy

1. **Path Versioning**: The major API version is part of the URI (`/api/v1/`).
2. **Backwards Compatibility**:
   - Adding new fields to response objects is non-breaking.
   - Adding optional fields or headers to requests is non-breaking.
   - Removing fields, renaming fields, or modifying HTTP semantics requires a new version (`/api/v2/`).
3. **Deprecation**: Deprecated endpoints will include standard headers:
   - `Deprecation: true`
   - `Sunset: <Date>`
   - `Link: </api/v2/...>; rel="successor-version"`
