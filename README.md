# ToolForge

ToolForge is a decoupled full-stack developer utilities portal with three core tools implemented (Phases **P0–P3** complete), backed by a Spring Boot REST API and a React + TypeScript SPA.

- **Live App (Vercel)**: [https://toolforge-nu.vercel.app/](https://toolforge-nu.vercel.app/)
- **Backend API Health (Render)**: [https://toolforge-gzbm.onrender.com/api/v1/health](https://toolforge-gzbm.onrender.com/api/v1/health) *(free tier may take ~30–60s to wake after idle)*

---

## Features Implemented

### 1. JSON Formatter & Validator (`/json`)
- **Format**: Pretty-print JSON with configurable indentation (`2` spaces, `4` spaces, or `tab`) and optional key sorting.
- **Minify**: Compact JSON payloads to a single line.
- **Validate**: Syntax validation with precise line and column error reporting and inline error line highlighting.
- **Collapsible Tree View**: Interactive expandable/collapsible JSON tree with Expand All / Collapse All controls.
- **Python Dict Auto-Conversion**: Detects Python dictionary syntax (single quotes, `True`/`False`/`None`, `\x` hex and string escapes) and offers one-click conversion to valid JSON.
- **Editor Polish**: Synchronized line numbers, copy button, loading states, and dark/light theme support.

### 2. Base64 & File Converter (`/base64`)
- **Three Stateful Tabs**: **Text**, **Image / PDF to Base64**, and **Base64 to Image / PDF** (each preserves its state when switching tabs).
- **UTF-8 Text Encode & Decode**: Supports standard and **URL-safe Base64**, always uses UTF-8 (round-trips non-ASCII and emoji), and enforces strict multiple-of-4 padding on standard decoding.
- **Image & PDF ↔ Base64**:
  - Supports **PNG, JPEG, GIF (`GIF87a`/`GIF89a`), WebP, and PDF (`%PDF-`)** up to **5 MB**.
  - **Magic-byte validation** (`FileTypeDetector`) inspects actual file signatures — never trusting extensions or client-declared MIME types — rejecting unknown/spoofed files with `415 Unsupported Media Type`.
  - Decode endpoint accepts raw Base64 or `data:<mime>;base64,...` URIs, ignores declared MIME types, and returns raw bytes with the detected `Content-Type` and `X-Content-Type-Options: nosniff`.
  - **UX & Validation**: Drag-and-drop zone and file picker, client-side 5 MB size and type checks before calling the API, Data URI vs Raw Base64 output toggle, live `<img>` and embedded `<iframe>` PDF previews, copy button, and download buttons (`.base64.txt` / `decoded.<ext>`).

### 3. Diff Checker (`/diff`)
- **JSON Diff Mode**:
  - Structural path-based comparison (`$` root, `$.user.address.city`, `$[i]`) reporting `ADDED`, `REMOVED`, and `CHANGED` paths with old/new values and path filtering/search.
  - Configurable **Ignore key order** and **Ignore whitespace** toggles (both enabled by default).
  - Format Both utility, Load Sample, Swap, Clear, Copy, and Python dict auto-detection/conversion.
- **Text Diff Mode**: Line-by-line comparison with **Ignore whitespace**, **Ignore case**, and **Context lines** (`0–100`) options.
- **Output Views**: **Side-by-Side** (default for both modes), **Unified** GitHub-style hunks (`@@ -a,b +c,d @@`), and **Path Changes** (JSON mode), with a summary counts bar.
- **Myers O(ND) Algorithm**: Standalone learning implementation (`MyersDiff`) cross-verified against `java-diff-utils` across fixture tests (production `DiffService` continues using `java-diff-utils`).

### Platform & Infrastructure (Foundation)
- React SPA with light/dark theme toggle, responsive layout, and Vite `/api` dev proxy + backend CORS.
- Standardized `ApiErrorResponse` schema via `GlobalExceptionHandler` (`VALIDATION_FAILED`, `INVALID_JSON_SYNTAX`, `EMPTY_INPUT`, `INVALID_BASE64`, `UNSUPPORTED_MEDIA_TYPE`, `MISSING_FILE`, `PAYLOAD_TOO_LARGE`, `MALFORMED_REQUEST`).
- Request size limits via `RequestSizeLimitFilter`: **1 MB** default for JSON/Diff endpoints; **5 MB** file limit (**8 MB** Base64 JSON envelope) for `/api/v1/base64/image/*`.
- Docker Compose configuration for local PostgreSQL.
- Code formatting & linting via Spotless (Google Java Format), ESLint, and Prettier.

---

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/v1/health` | Service health check |
| `POST` | `/api/v1/json/format` | Format JSON (`indent`, `sortKeys`) |
| `POST` | `/api/v1/json/minify` | Minify JSON |
| `POST` | `/api/v1/json/validate` | Validate JSON with line and column coordinates |
| `POST` | `/api/v1/diff/text` | Line-by-line text diff (`ignoreWhitespace`, `ignoreCase`, `contextLines`) |
| `POST` | `/api/v1/diff/json` | Structural JSON + line diff (`ignoreKeyOrder`, `ignoreWhitespace`) |
| `POST` | `/api/v1/base64/text/encode` | Encode UTF-8 text to Base64 (`urlSafe`) |
| `POST` | `/api/v1/base64/text/decode` | Decode Base64 to UTF-8 text (`urlSafe`) |
| `POST` | `/api/v1/base64/image/encode` | Multipart upload (PNG, JPEG, GIF, WebP, PDF; max 5 MB) → Base64 & data URI |
| `POST` | `/api/v1/base64/image/decode` | Raw Base64 or data URI → decoded bytes with detected `Content-Type` |

See [API Conventions & Design Specification](docs/api-conventions.md) for the standard error schema and conventions.

---

## Architecture Overview

- **Backend (`/backend`)**: Java 21, Spring Boot 4.1.2, Spring WebMVC, Validation, Actuator, `java-diff-utils` 4.15, Lombok, Spotless.
- **Frontend (`/frontend`)**: React 19, TypeScript 6, Vite 8, Tailwind CSS 4, React Router 7, Vitest 5 + React Testing Library, ESLint, Prettier.
- **Database (scaffolded for P4)**: PostgreSQL via `docker-compose.yml`.

```text
toolforge/
├── backend/          # Spring Boot REST API service
├── frontend/         # React + TypeScript SPA
├── docs/             # API conventions & design specification
├── docker-compose.yml
├── .env.example
├── .gitignore
└── LICENSE
```

---

## Project Roadmap & Status

| Phase | Scope | Status |
|---|---|---|
| **P0** | Foundation (skeleton, Spring Boot, React, Tailwind/theme, CORS/proxy, lint/format, Postgres Compose, API docs) | Complete (`#1–#8`) |
| **P1** | JSON Formatter & Validator (API, errors, tree view, tests) | Complete (`#9–#17`) |
| **P2** | Base64, Image & PDF Converter (text, upload/decode, magic bytes, errors, UI, tests) | Complete (`#18–#26`) |
| **P3** | Diff Checker (text diff, JSON structural diff, toggles, views, Myers O(ND) diff) | Complete (`#27–#35`) |
| **P4** | Accounts & History (JPA, Flyway, JWT auth, Spring Security, history UI) | Planned (`#36–#46`) |
| **P5** | Shareable Links (expiry, anonymous vs logged-in rules, cleanup, UI) | Planned (`#47–#55`) |
| **P6** | Limits, API Keys & Public API (Bucket4j, `X-API-Key`, OpenAPI/Swagger) | Planned (`#56–#64`) |
| **P7** | Images, Storage, Cache & Async (image convert/metadata, S3, Redis, async diff, JSON extras) | Planned (`#65–#74`) |
| **P8** | Testing, Docker & CI/CD (JaCoCo, Testcontainers, Dockerfiles, GitHub Actions) | Planned (`#75–#84`) |
| **P9** | Deployment & Polish (profiles, hosted infra, cold-start UX, v1.0.0) | Planned (`#85–#94`) |

---

## Getting Started

### Prerequisites
- Java JDK 21+
- Node.js 20+ and npm 10+
- Docker and Docker Compose (optional for now; used starting in P4)

### Running the Backend
```bash
cd backend
./mvnw spring-boot:run
```
Health check:
```bash
curl http://localhost:8080/api/v1/health
```

### Running the Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` (routes: `/`, `/json`, `/base64`, `/diff`).

### Starting PostgreSQL (Optional)
```bash
docker compose up -d db
docker compose ps
docker compose down
```

---

## Testing & Code Quality

### Backend (Maven / JUnit / Spotless)
```bash
cd backend
./mvnw test            # Run unit & MockMvc tests (also runs spotless:check)
./mvnw spotless:check  # Check formatting only
./mvnw spotless:apply  # Auto-format Java files
```

### Frontend (Vitest / ESLint / Prettier)
```bash
cd frontend
npm run test           # Run Vitest + React Testing Library tests
npm run build          # Type-check (tsc -b) and production build
npm run lint           # Run ESLint
npm run lint:fix       # Auto-fix ESLint issues
npm run format:check   # Check Prettier formatting
npm run format         # Auto-format with Prettier
```

---

## License

This project is licensed under the [MIT License](LICENSE).
