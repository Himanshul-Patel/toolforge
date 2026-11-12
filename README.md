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

## Getting Started

### Prerequisites

- Java JDK 21+
- Node.js 20+ and npm 10+
- Docker and Docker Compose (for local database and cache services)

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

## License

This project is licensed under the [MIT License](LICENSE).
