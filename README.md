# Krikbuzz Live

A real-time, AI-powered cricket match centre combining live match
simulation, interactive fan engagement, predictive gaming and
grounded cricket intelligence.

Built as a solo full-stack competition project.

## Live Demo

- Application: https://krikbuzz-live-mu-hazel.vercel.app
- Backend: https://krikbuzz-live-production-17b51aa9.up.railway.app
- Repository: https://github.com/Udita2225/krikbuzz-live

## Key Features

### Live Match Centre
- Continuous simulated India vs Australia T20 matches.
- Ball-by-ball score updates through native WebSockets.
- Live scores, wickets, overs and current run rate.
- Target, required run rate and remaining deliveries.
- Legal and illegal delivery handling.
- Automatic innings transitions and continuous match cycles.

### Real-Time Communication
- Native WebSocket connections.
- Monotonically increasing ball sequence numbers.
- Ordered replay of missed deliveries after reconnection.
- Automatic reconnection with backoff.
- Duplicate and sequence-gap detection.
- REST-based initial scoreboard synchronization.

### Authentication and Authorization
- User registration and login.
- JWT-based authentication.
- BCrypt password hashing.
- Persistent frontend authentication sessions.
- Fan and administrator roles.
- Role-protected administrative simulation endpoint.

### Predictions and Leaderboard
Fans can predict the runs scored in the next over:

| Prediction | Runs |
|------------|------|
| Low | 0-5 |
| Medium | 6-10 |
| High | 11+ |

Scoring rules:

- Exact prediction: 10 points.
- Adjacent prediction: 3 points.
- Incorrect prediction: 0 points.

Predictions are locked once the relevant over begins.
Database constraints prevent duplicate predictions.
Results are resolved automatically, and leaderboard
rankings are calculated from stored prediction scores.

### Fan Chat
- Persistent match-specific messages.
- Authenticated message submission.
- AI-powered content moderation.
- Abusive messages rejected with HTTP 422.
- Rate limiting: five requests per user per ten seconds.
- Moderation failure handled without publishing unchecked messages.

### AI Commentary
- Immediate deterministic ball commentary.
- Asynchronous AI-assisted commentary generation.
- Commentary grounded in actual delivery data.
- Cached AI-selected commentary styles.
- Rate-limit handling and deterministic fallback.
- Commentary updates do not block live ball broadcasting.

### Ask AI
- Natural-language questions about the simulated match.
- Database-grounded match context.
- Deterministic answers for common statistical questions.
- LLM-assisted answers for more complex questions.
- Match cycle, innings, sequence and snapshot attribution.
- Graceful fallback when the AI provider is unavailable.

## Technology Stack

| Layer | Technology |
|-------|------------|
| Frontend | React, Vite, Tailwind CSS |
| Icons | Lucide React |
| Backend | Node.js, Express.js |
| Real-time | Native WebSockets (ws) |
| Database | PostgreSQL (Neon) |
| Authentication | JWT, BCrypt |
| AI Integration | Groq API |
| Testing | Node.js Test Runner, WebSocket Load Tests |
| Frontend Hosting | Vercel |
| Backend Hosting | Railway |
| Version Control | Git and GitHub |

## System Architecture

```mermaid
flowchart TD
    A[React Frontend - Vercel]
    B[Express Backend - Railway]
    C[Native WebSocket Server]
    D[Cricket Simulation Engine]
    E[PostgreSQL - Neon]
    F[Groq AI]
    G[Prediction Engine]
    H[Authentication and Moderation]

    A <-->|REST API| B
    A <-->|WebSocket| C
    B --> H
    B <--> E
    D --> E
    D --> C
    D --> G
    G --> E
    B --> F
    D --> F
    F --> C
```

## Project Structure

```text
krikbuzz-live/
├── backend/
│   ├── database/
│   │   ├── schema.sql
│   │   └── init.js
│   ├── scripts/
│   │   └── websocket-load-test.js
│   ├── src/
│   │   ├── middleware/
│   │   ├── realtime/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── db.js
│   │   └── server.js
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   ├── .env.example
│   └── package.json
├── .gitignore
└── README.md
```

## REST API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/health | Service and database health |
| POST | /api/auth/signup | Register a fan |
| POST | /api/auth/login | Authenticate a user |
| GET | /api/auth/me | Verify authentication |
| GET | /api/matches | List matches |
| GET | /api/matches/:id | Current match details |
| GET | /api/matches/:id/balls | Retrieve stored deliveries |
| POST | /api/matches/:id/predictions | Submit prediction |
| GET | /api/matches/:id/predictions | User predictions |
| GET | /api/matches/:id/leaderboard | Match leaderboard |
| GET | /api/matches/:id/chat | Retrieve chat messages |
| POST | /api/matches/:id/chat | Send moderated message |
| POST | /api/matches/:id/ask | Ask a match question |
| POST | /api/matches/:id/simulate | Admin-only simulation |

Protected endpoints require:

```http
Authorization: Bearer <JWT_TOKEN>
```

## WebSocket Protocol

Connect using:

```text
/ws?matchId=demo&since=<lastReceivedSequence>
```

Illustrative ball event:

```json
{
  "type": "ball",
  "match_id": "demo",
  "seq": 8428,
  "cycle": 35,
  "innings": 1,
  "over_number": 5,
  "ball_number": 2,
  "runs": 4,
  "extras": 0,
  "is_legal": true,
  "is_wicket": false
}
```

### Reconnection Strategy

1. The client stores its latest received sequence.
2. On reconnection, it sends that sequence to the server.
3. The server retrieves missed deliveries from PostgreSQL.
4. Historical deliveries are replayed in ascending order.
5. Live events generated during replay are temporarily buffered.
6. Buffered events are delivered without duplicating sequences.
7. The server sends a ready event.
8. The client resumes normal live streaming.

Initial connections retrieve a recent delivery window rather
than replaying the entire match history.

## Database Design

The application uses five primary relational entities:

- Users
- Matches
- Balls
- Predictions
- Chat messages

Database transactions, row-level locking, unique constraints
and indexes support consistent match updates, ordered ball
sequences and prediction integrity.

Match cycles distinguish successive simulated matches while
preserving historical deliveries and fan engagement data.

## AI Grounding and Reliability

The AI layer uses stored match data rather than treating
the language model as the source of truth.

Common statistical questions are answered directly from
database calculations. More complex questions use a
structured match context supplied to the language model.

Commentary generation runs asynchronously so that AI
provider latency does not block live cricket updates.

Reliability mechanisms include:

- Database-derived statistical answers.
- Source sequence and snapshot attribution.
- Deterministic commentary fallback.
- Commentary style caching.
- Model-specific rate limiting.
- Provider cooldown handling.
- Fail-closed chat moderation.

These mechanisms reduce hallucination risk but do not
guarantee that every free-form LLM response is error-free.

## Testing and Performance

### Unit Testing

30 unit tests passed, covering cricket engine behavior
and prediction scoring.

### Production WebSocket Load Test

Tested against the deployed Railway backend on
27 December 2026.

| Metric | Result |
|--------|--------|
| Concurrent clients | 50 |
| Verified ball events | 5 |
| Successful deliveries | 250/250 |
| Maximum reported latency | 20 ms |
| Maximum delivery spread | 26 ms |
| Sequence gaps detected | 0 |
| Duplicate sequences detected | 0 |
| Required latency threshold | 1000 ms |
| Script result | PASS |

All 50 clients connected and completed replay.

Reported latency uses server and client wall-clock
timestamps and is sensitive to clock synchronization.
Delivery spread is measured on the receiving machine
and does not depend on cross-machine clock alignment.

These results describe a specific test run, not a
guaranteed latency service-level agreement.

### Production Functionality Testing

- Fan authentication.
- Prediction submission and automatic scoring.
- Leaderboard updates.
- Normal chat message acceptance.
- Abusive message rejection.
- Database-grounded match answers.
- Mobile layout spot check.
- Concurrent WebSocket delivery.

## Local Setup

### Prerequisites

- Node.js 22.12+ or a compatible newer version.
- npm
- PostgreSQL database
- Groq API key
- Git

### Clone the Repository

```bash
git clone https://github.com/Udita2225/krikbuzz-live.git
cd krikbuzz-live
```

### Backend Setup

```bash
cd backend
npm ci
```

Create a `.env` file using `.env.example` as a reference.

```env
PORT=5000
NODE_ENV=development
FRONTEND_URL=http://localhost:5173
DATABASE_URL=your_postgresql_connection_string
JWT_SECRET=your_secure_jwt_secret
GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=openai/gpt-oss-20b
GROQ_ASK_MODEL=openai/gpt-oss-120b
GROQ_COMMENTARY_MODEL=openai/gpt-oss-20b
GROQ_MODERATION_MODEL=qwen/qwen3.8-27b
```

Initialize the database:

```bash
npm run db:init
```

Start the backend:

```bash
npm run dev
```

### Frontend Setup

Open another terminal:

```bash
cd frontend
npm ci
```

Create a frontend `.env` file:

```env
VITE_API_URL=http://localhost:5000
VITE_WS_URL=ws://localhost:5000
```

Start the frontend:

```bash
npm run dev
```

Open http://localhost:5173.

Use a separate development database when running another
simulator alongside the production deployment.

## Running Tests

From the backend directory:

```bash
npm test
```

With the backend running:

```bash
node scripts/websocket-load-test.js
```

Production testing using PowerShell:

```powershell
$env:TEST_API_URL="https://krikbuzz-live-production-17b51aa9.up.railway.app"
$env:TEST_WS_URL="wss://krikbuzz-live-production-17b51aa9.up.railway.app"
node scripts/websocket-load-test.js
```

## Security

- Password hashing using BCrypt.
- Signed JWT authentication.
- Role-based authorization.
- Parameterized SQL queries.
- Environment-based secret management.
- Configurable REST CORS allowlist.
- Request body size limits.
- Chat rate limiting and AI moderation.
- Database-level prediction uniqueness.

## Scaling to 100,000 Concurrent Users

The current implementation uses a single backend instance.

A future large-scale architecture would introduce:

- Horizontally scaled WebSocket gateways.
- Redis Pub/Sub or a distributed event broker.
- A dedicated simulation producer.
- Distributed rate limiting.
- Shared caching and AI request queues.
- Database read replicas and partitioning.
- Connection-aware load balancing.
- Centralized monitoring and observability.

```mermaid
flowchart TD
    A[Concurrent Users] --> B[Load Balancer]
    B --> C[WebSocket Gateway 1]
    B --> D[WebSocket Gateway 2]
    B --> E[WebSocket Gateway N]
    F[Simulation Producer] --> G[Event Broker]
    G --> C
    G --> D
    G --> E
    F --> H[PostgreSQL]
    F --> I[AI Processing Queue]
```

This is a proposed scaling architecture, not an implemented
or tested 100,000-user deployment.

## Known Limitations

- Match data is simulated, not an official cricket feed.
- Player selection and strike rotation are simplified.
- AI availability depends on provider quotas.
- Some commentary uses cached styles or deterministic fallback.
- Chat and leaderboard updates use periodic REST polling.
- Rate-limit state and commentary caches are instance-local.
- Current deployment uses a single backend replica.
- Hosting availability depends on provider plan limits
  and remaining trial credits.

## Future Enhancements

- Distributed WebSocket infrastructure.
- Progressive Web App and offline support.
- Push notifications.
- Voice-based cricket assistant.
- AI-generated innings summaries.
- More detailed cricket simulation and player statistics.

## AI-Assisted Development

AI tools were used to assist with architecture planning,
implementation, debugging, testing and documentation.

The project was developed as a solo submission with
incremental Git commits and local and production testing.

## Author

Udita

B.Tech - Computer Science and Engineering

GitHub: https://github.com/Udita2225

---

Krikbuzz Live — Every ball. Every moment. Real time.
## Feature Completion Status

| Feature | Status |
|---|---|
| Authentication and authorization | Implemented |
| Continuous match simulation | Implemented |
| Real-time WebSocket streaming | Implemented |
| Ordered reconnection replay | Implemented |
| Over predictions and scoring | Implemented |
| Leaderboard | Implemented |
| Persistent fan chat | Implemented |
| AI chat moderation | Implemented |
| Asynchronous AI-assisted commentary | Implemented with caching and fallback |
| Database-grounded Ask AI | Implemented |
| Admin simulation endpoint | Implemented |
| Responsive interface | Implemented |
| Unit tests | 30 passed |
| Production 50-client load test | Passed |
| AI innings summary | Not implemented |
| PWA and offline support | Not implemented |
| Push notifications | Not implemented |
| Voice assistant | Not implemented |

## AI Usage Log

| Development Phase | AI Assistance |
|---|---|
| Planning | Architecture and technology selection |
| Database | Schema design and relational constraints |
| Backend | REST API and authentication implementation |
| Cricket Engine | Simulation and scoring logic |
| Real-Time | WebSocket broadcasting and replay |
| Frontend | React components and responsive layout |
| AI Integration | Prompt design, moderation and grounding |
| Debugging | Error analysis and corrective implementation |
| Testing | Unit tests and concurrent client test scripts |
| Deployment | Railway, Vercel and environment configuration |
| Documentation | README and architecture documentation |

ChatGPT was used throughout development as an AI coding
assistant. Generated suggestions were integrated into
the project through incremental implementation, debugging
and testing.

Groq is used within the application for AI-powered
commentary, chat moderation and grounded match questions.

## Architecture Documentation

Detailed system diagrams, database relationships,
sequence diagrams, engineering trade-offs and proposed
scalability improvements are available in
[ARCHITECTURE.md](./ARCHITECTURE.md).
## Evaluator Test Login

Live application:
https://krikbuzz-live-mu-hazel.vercel.app

### Fan Account

- Email: evaluator@example.com
- Password: KrikbuzzDemo2026!
- Role: Fan

This dedicated public demonstration account allows
evaluators to test predictions, leaderboards, fan chat
and Ask AI without creating a new account.

Evaluators may also register their own fan account.

Administrator credentials are not published for
security reasons. Administrative functionality can
be demonstrated during the technical walkthrough.