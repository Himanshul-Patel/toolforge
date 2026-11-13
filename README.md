# ToolForge

ToolForge is a modern developer utilities portal providing essential engineering tools:
- **JSON Formatter & Validator**: Format, minify, and validate JSON payloads with precise line/column syntax error detection.
- **Base64 & Image Converter**: Encode and decode text and images with magic-byte file validation.
- **Diff Checker**: Line-by-line visual text diff and syntax-aware JSON structural diffing.

---

## Architecture Overview

ToolForge is built as a decoupled full-stack application:

- **Backend (`/backend`)**: Java 21 / Spring Boot 3 REST API
  - Modules: Spring Web, Spring Security, Spring Data JPA, Actuator, Flyway
  - Database: PostgreSQL
  - Cache & Rate Limiting: Redis & Bucket4j
- **Frontend (`/frontend`)**: React 18 + TypeScript SPA
  - Tooling: Vite, Tailwind CSS, Lucide Icons, React Router

---

## Repository Structure

```
toolforge/
├── backend/          # Spring Boot API service
├── frontend/         # React SPA web client
├── docs/             # Technical specifications & API documentation
├── .gitignore        # Root git ignore rules
└── LICENSE           # MIT License
```

---

## Documentation

- [API Conventions & Design Specification](docs/api-conventions.md): Unified REST endpoints, HTTP status codes, standard error JSON schema, and sample responses.

---

## Getting Started

### Prerequisites

- Java JDK 21+
- Node.js 20+ and npm 10+
- Docker and Docker Compose (for local database and cache services)

---

### Starting the Database (PostgreSQL)

1. Start the PostgreSQL container in the background:
   ```bash
   docker compose up -d db
   ```
2. Verify container status and health:
   ```bash
   docker compose ps
   ```
3. Stop the database:
   ```bash
   docker compose down
   ```

---

### Running the Backend

1. Navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Build and run with Maven:
   ```bash
   ./mvnw spring-boot:run
   ```
3. Verify backend health:
   ```bash
   curl http://localhost:8080/api/v1/health
   ```

---

### Running the Frontend

1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the Vite development server:
   ```bash
   npm run dev
   ```
4. Open your browser at `http://localhost:5173`.

---

## Code Quality & Tooling

### Backend (Java / Spotless)
- Check formatting:
  ```bash
  cd backend && ./mvnw spotless:check
  ```
- Auto-format all Java files:
  ```bash
  cd backend && ./mvnw spotless:apply
  ```

### Frontend (TypeScript / ESLint & Prettier)
- Check linting:
  ```bash
  cd frontend && npm run lint
  ```
- Auto-fix lint issues:
  ```bash
  cd frontend && npm run lint:fix
  ```
- Auto-format with Prettier:
  ```bash
  cd frontend && npm run format
  ```
- Check formatting without modifying files:
  ```bash
  cd frontend && npm run format:check
  ```

---

## License

This project is licensed under the [MIT License](LICENSE).
