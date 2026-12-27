-- Users
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role VARCHAR(10) NOT NULL DEFAULT 'fan'
        CHECK (role IN ('fan', 'admin')),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Matches
CREATE TABLE IF NOT EXISTS matches (
    id VARCHAR(50) PRIMARY KEY,
    team_a VARCHAR(100) NOT NULL,
    team_b VARCHAR(100) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'live'
        CHECK (status IN ('upcoming', 'live', 'completed')),
    current_innings INTEGER NOT NULL DEFAULT 1,
    total_overs INTEGER NOT NULL DEFAULT 20,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Ball-by-ball events
CREATE TABLE IF NOT EXISTS balls (
    id BIGSERIAL PRIMARY KEY,
    match_id VARCHAR(50) NOT NULL
        REFERENCES matches(id),
    seq BIGINT NOT NULL,
    innings INTEGER NOT NULL,
    over_number INTEGER NOT NULL,
    ball_number INTEGER NOT NULL,
    batsman VARCHAR(100) NOT NULL,
    bowler VARCHAR(100) NOT NULL,
    runs INTEGER NOT NULL DEFAULT 0
        CHECK (runs >= 0),
    extras INTEGER NOT NULL DEFAULT 0
        CHECK (extras >= 0),
    extra_type VARCHAR(20),
    is_legal BOOLEAN NOT NULL DEFAULT TRUE,
    is_wicket BOOLEAN NOT NULL DEFAULT FALSE,
    commentary TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (match_id, seq)
);

-- Fan predictions
CREATE TABLE IF NOT EXISTS predictions (
    id BIGSERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL
        REFERENCES users(id),
    match_id VARCHAR(50) NOT NULL
        REFERENCES matches(id),
    innings INTEGER NOT NULL,
    over_number INTEGER NOT NULL,
    prediction VARCHAR(10) NOT NULL
        CHECK (prediction IN ('0-5', '6-10', '11+')),
    points INTEGER NOT NULL DEFAULT 0,
    is_resolved BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (user_id, match_id, innings, over_number)
);

-- Fan chat
CREATE TABLE IF NOT EXISTS chat_messages (
    id BIGSERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL
        REFERENCES users(id),
    match_id VARCHAR(50) NOT NULL
        REFERENCES matches(id),
    message TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Performance indexes
CREATE INDEX IF NOT EXISTS idx_chat_match
ON chat_messages(match_id, id);

CREATE INDEX IF NOT EXISTS idx_predictions_match
ON predictions(match_id, innings, over_number);

CREATE INDEX IF NOT EXISTS idx_predictions_user
ON predictions(user_id);

-- Always-live demo match
INSERT INTO matches (
    id, team_a, team_b, status, total_overs
)
VALUES (
    'demo', 'India', 'Australia', 'live', 20
)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE matches
ADD COLUMN IF NOT EXISTS cycle INTEGER NOT NULL DEFAULT 1;

ALTER TABLE balls
ADD COLUMN IF NOT EXISTS cycle INTEGER NOT NULL DEFAULT 1;

ALTER TABLE predictions
ADD COLUMN IF NOT EXISTS cycle INTEGER NOT NULL DEFAULT 1;

ALTER TABLE predictions
DROP CONSTRAINT IF EXISTS
predictions_user_id_match_id_innings_over_number_key;

CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_prediction_cycle
ON predictions (
    user_id, match_id, cycle, innings, over_number
);

CREATE INDEX IF NOT EXISTS idx_balls_match_cycle
ON balls (match_id, cycle, innings, seq);