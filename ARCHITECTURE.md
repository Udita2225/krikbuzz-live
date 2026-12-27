# Krikbuzz Live - System Architecture

## 1. Architecture Overview

Krikbuzz Live is a mobile-first, real-time cricket match
centre built using a client-server architecture with
persistent storage and asynchronous AI integration.

## 2. System Architecture Diagram

```mermaid
flowchart TD
    U[Fans and Administrators]
    F[React Frontend - Vercel]
    B[Express REST API - Railway]
    W[Native WebSocket Server]
    S[Cricket Simulator]
    P[Prediction Engine]
    D[(PostgreSQL - Neon)]
    A[Groq AI Service]
    M[Chat Moderation]
    C[Commentary Service]
    Q[Grounded Ask AI]

    U --> F
    F <-->|HTTPS REST| B
    F <-->|WSS| W
    B <--> D
    S --> D
    S --> W
    S --> P
    P --> D
    S --> C
    C --> A
    C --> D
    C --> W
    B --> M
    M --> A
    B --> Q
    Q --> D
    Q --> A
```

## 3. Component Responsibilities

| Component | Responsibility |
|---|---|
| React Frontend | Responsive match centre and fan interaction |
| Express API | Authentication and business logic |
| WebSocket Server | Real-time delivery and ordered replay |
| Cricket Simulator | Continuous ball generation and scoring |
| Prediction Engine | Prediction validation and point allocation |
| PostgreSQL | Persistent application data |
| Groq AI | Commentary, moderation and grounded answers |

## 4. Data Model

```mermaid
erDiagram
    USERS ||--o{ PREDICTIONS : submits
    USERS ||--o{ CHAT_MESSAGES : sends
    MATCHES ||--o{ BALLS : contains
    MATCHES ||--o{ PREDICTIONS : receives
    MATCHES ||--o{ CHAT_MESSAGES : contains

    USERS {
        int id PK
        string name
        string email UK
        string password_hash
        string role
        timestamp created_at
    }

    MATCHES {
        string id PK
        string team_a
        string team_b
        string status
        int current_innings
        int total_overs
        int cycle
    }

    BALLS {
        bigint id PK
        string match_id FK
        bigint seq
        int cycle
        int innings
        int over_number
        int ball_number
        string batsman
        string bowler
        int runs
        int extras
        string extra_type
        boolean is_legal
        boolean is_wicket
        string commentary
        timestamp created_at
    }

    PREDICTIONS {
        int user_id FK
        string match_id FK
        int cycle
        int innings
        int over_number
        string prediction
        int points
        boolean is_resolved
        timestamp created_at
    }

    CHAT_MESSAGES {
        int user_id FK
        string match_id FK
        string message
        timestamp created_at
    }
```

### Data Integrity

- Unique match and sequence combinations prevent duplicate balls.
- Unique user, match, cycle, innings and over combinations
  prevent duplicate predictions.
- Foreign keys maintain relational integrity.
- Database transactions protect match and prediction updates.
- Row-level locking coordinates concurrent operations.
- Indexes support match history and leaderboard queries.

## 5. Live Ball Processing

```mermaid
sequenceDiagram
    participant S as Simulator
    participant D as PostgreSQL
    participant P as Prediction Engine
    participant W as WebSocket Server
    participant F as Frontend
    participant A as AI Service

    S->>D: Begin transaction and lock match
    S->>S: Generate delivery and calculate score
    S->>D: Persist delivery with sequence
    opt Over or innings completed
        S->>P: Resolve applicable predictions
        P->>D: Update prediction points
    end
    S->>D: Commit transaction
    S->>W: Broadcast ball event
    W->>F: Update live scoreboard
    S->>A: Schedule commentary asynchronously
    A->>D: Persist updated commentary when available
    A->>W: Publish commentary update
    W->>F: Refresh commentary
```

The simulator runs approximately every 2.5 seconds under
normal operating conditions. A running guard prevents
overlapping simulation operations within the instance.

Legal deliveries determine over progression. Wides and
no-balls contribute runs without advancing the legal
delivery count.

## 6. WebSocket Reconnection and Replay

Endpoint:

`/ws?matchId=demo&since=<lastReceivedSequence>`

```mermaid
sequenceDiagram
    participant C as Client
    participant W as WebSocket Server
    participant D as PostgreSQL

    C->>W: Connect with last received sequence
    W->>D: Retrieve missed deliveries
    D-->>W: Ordered historical deliveries
    W-->>C: Replay missed deliveries
    Note over W: Buffer concurrent live events
    W-->>C: Flush buffered events in sequence
    W-->>C: Ready event
    W-->>C: Continue live streaming
```

### Reliability Mechanisms

- Monotonically increasing sequence numbers.
- Persistent delivery history.
- Ordered replay in batches.
- Buffering of live events during replay.
- Duplicate suppression.
- Client-side sequence-gap detection.
- Automatic reconnection with backoff.
- REST scoreboard synchronization after replay.

## 7. Authentication and Authorization

```mermaid
flowchart TD
    A[User Login or Registration]
    B[Express Authentication API]
    C[Password Verification]
    D[JWT Issued]
    E[Protected API Request]
    F[JWT Verification]
    G{Authorized Role?}
    H[Execute Request]
    I[Reject Request]

    A --> B
    B --> C
    C --> D
    D --> E
    E --> F
    F --> G
    G -->|Yes| H
    G -->|No| I
```

Passwords are hashed using BCrypt.

JWT tokens authenticate protected requests.

Fan and administrator roles enforce access control.
Administrative simulation requires administrator privileges.

## 8. Prediction Architecture

Predictions are accepted for an upcoming unstarted over.

Supported ranges:

- 0-5 runs
- 6-10 runs
- 11 or more runs

The prediction service validates the match cycle,
innings and over before accepting a prediction.

A database uniqueness constraint prevents repeated
predictions by the same user for the same over.

When an over completes, the prediction engine calculates
the actual runs and allocates points:

- Exact range: 10 points.
- Adjacent range: 3 points.
- Incorrect range: 0 points.

Leaderboard rankings are derived from persisted results.

## 9. AI Architecture

### 9.1 Commentary

Every ball receives immediate deterministic commentary.

AI-assisted commentary runs asynchronously using actual
delivery attributes. Cached AI-selected styles reduce
repeated provider requests.

If the provider is unavailable or rate limited, the
deterministic commentary remains available.

### 9.2 Chat Moderation

```mermaid
flowchart TD
    A[Fan Message]
    B[Authentication and Rate Limit]
    C[Input Validation]
    D[AI Moderation]
    E{Allowed?}
    F[Persist Message]
    G[Reject with HTTP 422]
    H[Return Service Error]

    A --> B
    B --> C
    C --> D
    D --> E
    E -->|Yes| F
    E -->|No| G
    D -->|Provider Failure| H
```

Moderation failures do not publish unchecked messages.

The rate limit allows five requests per user within
ten seconds.

### 9.3 Grounded Ask AI

```mermaid
flowchart TD
    A[User Question]
    B[Retrieve Database Snapshot]
    C{Deterministic Answer Available?}
    D[Calculate Answer from Database]
    E[Build Structured Match Context]
    F[Groq Language Model]
    G[Answer with Source Metadata]
    H[Graceful Fallback]

    A --> B
    B --> C
    C -->|Yes| D
    C -->|No| E
    E --> F
    D --> G
    F --> G
    F -->|Failure| H
```

Database-derived answers are preferred for common
statistical questions.

Complex questions use a structured match snapshot
containing relevant scores, innings and recent deliveries.

Responses include source metadata for traceability.

Grounding reduces hallucination risk but does not
guarantee error-free free-form AI responses.

## 10. Deployment Architecture

```mermaid
flowchart LR
    A[User Browser]
    B[Vercel Frontend]
    C[Railway Backend]
    D[(Neon PostgreSQL)]
    E[Groq API]

    A -->|HTTPS| B
    A <-->|HTTPS and WSS| C
    C <-->|PostgreSQL TLS| D
    C <-->|HTTPS| E
```

The current deployment uses one backend replica.

Environment variables configure database connectivity,
JWT signing, AI models and permitted frontend origins.

Secrets are not intended to be committed to source control.

## 11. Engineering Trade-offs

| Decision | Benefit | Trade-off |
|---|---|---|
| Native WebSockets | Direct real-time protocol control | Manual reconnect and replay logic |
| PostgreSQL | Persistence and transactional integrity | Database access adds latency |
| Single simulator | Simpler event coordination | Requires redesign for multiple replicas |
| Asynchronous AI | AI does not block live delivery | Commentary may update later |
| AI style caching | Lower provider usage | Not every ball triggers a fresh LLM call |
| Deterministic statistical answers | Accurate stored-data calculations | Limited predefined question coverage |
| REST polling for chat and leaderboard | Simpler implementation | Additional periodic requests |
| In-memory rate limiting | Lightweight enforcement | Not shared across replicas |
| Recent initial replay window | Reduced connection overhead | Older history requires retrieval |
| Simulated match | Continuous demonstration | Not an official live cricket feed |

## 12. Performance Validation

Production WebSocket testing on 27 December 2026:

- 50 concurrent clients connected.
- All clients completed replay.
- Five ball events verified.
- 250 out of 250 expected deliveries received.
- Maximum reported latency: 20 milliseconds.
- Maximum delivery spread: 26 milliseconds.
- No sequence gaps or duplicates detected by the test.
- Test result: PASS.

The latency calculation depends on synchronization
between server and client clocks. Delivery spread is
measured using the receiving machine's clock.

Results represent a specific test run rather than a
guaranteed service-level agreement.

## 13. Proposed Scaling to 100,000 Users

```mermaid
flowchart TD
    A[100000 Concurrent Users]
    L[Connection-Aware Load Balancer]
    W1[WebSocket Gateway 1]
    W2[WebSocket Gateway 2]
    W3[WebSocket Gateway N]
    R[Distributed Event Broker]
    S[Dedicated Simulation Producer]
    D[(Partitioned PostgreSQL)]
    Q[AI Job Queue]
    AI[AI Workers]
    C[Shared Cache and Rate Limiter]

    A --> L
    L --> W1
    L --> W2
    L --> W3
    S --> R
    R --> W1
    R --> W2
    R --> W3
    S --> D
    S --> Q
    Q --> AI
    AI --> D
    AI --> R
    W1 --> C
    W2 --> C
    W3 --> C
```

A larger deployment would separate simulation from
WebSocket gateways and distribute committed ball events
through a shared event broker.

Additional improvements would include:

- Redis Pub/Sub or a durable distributed event stream.
- Horizontally scaled WebSocket gateways.
- Dedicated simulation leadership.
- Distributed rate limiting.
- Database partitioning and read replicas.
- Shared AI caching and background job processing.
- Heartbeats and backpressure management.
- Monitoring, alerting and automated recovery.

This architecture is proposed future work and has not
been implemented or validated at 100,000-user scale.

## 14. Known Limitations

- Single backend instance.
- Simplified cricket player and strike simulation.
- AI provider quota dependency.
- Instance-local caches and rate limits.
- Periodic polling for some frontend components.
- Hosting availability depends on provider plan limits.
- Free-form AI answers require further evaluation.

## Author

Udita

Krikbuzz Live - Full Stack Developer Track