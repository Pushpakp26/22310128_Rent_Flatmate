# NestMatch | System Architecture & Design

This document details the core architectural subsystems of NestMatch: compatibility scoring, Gemini LLM integration, WebSocket-based real-time chat, and the event-driven notification flow.

```mermaid
graph TD
    Tenant[Tenant Client] -->|1. Update Profile| API[Express API Server]
    Owner[Owner Client] -->|2. Create Listing| API
    API -->|3. Clear Cache| DB[(SQLite Database)]
    Tenant -->|4. Request Match Score| API
    API -->|5. Check DB Cache| DB
    API -->|6. Query API| Gemini[Google Gemini API]
    Gemini -.->|7. Return JSON Score| API
    API -->|8. Fallback Algorithm| Rules[Fallback Rules Engine]
    API -->|9. Save Cache & Return| DB
    Tenant -->|10. Express Interest| API
    API -->|11. Trigger Email| SMTP[Nodemailer / SMTP]
```

---

## 1. Compatibility Scoring Design

The compatibility engine matches tenant profiles against room listings, scoring them from `0` to `100`. To prevent expensive, redundant calculations, scores are persisted in the `CompatibilityScore` table. The cache is invalidated dynamically:
- **Tenant updates profile**: All cached scores for that tenant are purged (`invalidateTenantScores`).
- **Owner updates listing**: All cached scores for that listing are purged (`invalidateListingScores`).

When a tenant views listings, the engine checks the database cache first. If empty, it computes a new score. The scoring utilizes two core dimensions:

*   **Budget Compatibility (Max 50 points)**:
    *   *Within Budget*: Full 50 points if rent falls inside the tenant's `minBudget` and `maxBudget` range.
    *   *Under Budget*: 45 points if rent is below `minBudget` (offering savings, but adjusting for potential mismatch in expectations).
    *   *Over Budget*: Penalized linearly based on the percentage exceeded. The penalty is calculated as:
        $$\text{Penalty} = \min\left(50, \text{round}\left(\frac{\text{rent} - \text{maxBudget}}{\text{maxBudget}} \times 100\right)\right)$$
        The budget score is $\max(0, 50 - \text{Penalty})$.

*   **Location Compatibility (Max 50 points)**:
    *   *Exact Match*: 50 points if strings match exactly (case-insensitive).
    *   *Partial/Substring Match*: 35 points if one location string contains the other.
    *   *Token Overlap Match*: 20 points if separate words (length $>2$) overlap.
    *   *No Match*: 10 points (prevents complete exclusion so listings remain discoverable).

---

## 2. LLM Integration and Fallback

NestMatch integrates `gemini-1.5-flash` to evaluate contextual, human-entered compatibility (e.g., matching "Downtown Highrise" to "Downtown Core").

*   **Prompt Structure & JSON Enforcement**: The engine queries Gemini with structured inputs (Listing location, rent, type, furnishing; Tenant location preference, budget limits). It explicitly mandates a JSON payload: `{ "score": number, "explanation": string }`.
*   **Error Boundaries and Resiliency**: The LLM request is wrapped in a `try-catch` block. If the API key is missing/invalid, network timeouts occur, or the response fails to parse as valid JSON, the application catches the error and invokes the deterministic **Rule-Based Fallback Engine** (`calculateFallbackCompatibility`).
*   **Auditability**: Scores saved via the fallback engine have their `isFallback` column set to `true` in the database, enabling admins to monitor LLM availability and quality.

---

## 3. Real-Time Chat Implementation

The real-time chat facilitates communication between tenants and listing owners using the `ws` library.

*   **Handshake and Token Authentication**: The HTTP server intercepts `upgrade` requests. The client provides a JWT in the URL query string (`?token=...`). The server decodes and verifies the token using the shared `JWT_SECRET`. If valid, it binds the connection and routes it to the WebSocket server; otherwise, it sends `401 Unauthorized` or `403 Forbidden` and terminates the socket.
*   **Socket Registry**: Connected sockets are stored in an in-memory `activeSockets` map (`userId -> ws`).
*   **Authorization Guard**: Before dispatching message events, the server checks the `Interest` junction table. Messaging is strictly blocked (returning a socket error) unless the owner has transitioned the relationship to `ACCEPTED`.
*   **Dispatch and Persistence**: Received messages are saved to the SQLite database via Prisma and pushed to the recipient's socket if they are online. An acknowledgment (`message_sent_ack`) is sent back to the sender to synchronize message delivery states.

---

## 4. Notification Flow

The notification subsystem handles transactional emails triggered by tenant-owner interactions.

```
[Tenant Expresses Interest]
            │
            ▼
[Retrieve/Compute Compatibility Score]
            │
    ┌───────┴───────┐
    ▼               ▼
[Score >= 80]   [Score < 80]
    │               │
    ▼               ▼
[Send Email Alert] [Skip Email]
```

*   **High-Compatibility Alerts**: When a tenant applies to a room, the system retrieves the compatibility score. If the score is $\ge 80$, the system fires a Nodemailer email to the owner. This email summarizes the tenant's profile and includes the match explanation (Gemini or fallback). If the match is below 80, the email is skipped to avoid inbox fatigue.
*   **Application Decisions**: When an owner accepts or declines an application, the status updates in the `Interest` table, triggering an immediate status update email to the tenant.
*   **SMTP Transport & Ethereal Fallback**: The app configures Nodemailer using variables defined in `.env`. If SMTP variables are missing, the system utilizes Nodemailer's auto-test feature to create a temporary Ethereal SMTP account. The email viewing URL is printed to the console log, maintaining operational flow during local testing without credentials.
