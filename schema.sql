-- ============================================================================
-- 1. EXTENSIONS & ENUMS
-- ============================================================================

-- Enable UUID extension (optional, but good practice for distributed systems)
-- For this project, we'll use SERIAL (integers) for simplicity, but know UUID exists.
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Define custom types for consistency (Roadmap: Data Types)
CREATE TYPE user_role AS ENUM ('admin', 'user');
CREATE TYPE reservation_status AS ENUM ('confirmed', 'cancelled', 'pending');

-- ============================================================================
-- 2. USERS TABLE (Authentication & Authorization)
-- ============================================================================
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,      -- UNIQUE constraint prevents duplicate emails
    password_hash VARCHAR(255) NOT NULL,     -- Never store plain text passwords
    role user_role NOT NULL DEFAULT 'user',  -- RBAC (Role-Based Access Control)
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), -- Timezone-aware timestamp
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index for faster login lookups (Roadmap: Performance Optimization)
CREATE INDEX idx_users_email ON users(email);

-- ============================================================================
-- 3. MOVIES TABLE (Core Content)
-- ============================================================================
CREATE TABLE movies (
    id SERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    description TEXT,                        -- TEXT for longer content
    poster_url VARCHAR(500),                 -- URL to image storage (S3, etc.)
    genre VARCHAR(100),                      -- Consider separate table if complex
    duration_minutes INTEGER NOT NULL,       -- Store as integer, format in API
    released_at DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 4. AUDITORIUMS TABLE (Physical Infrastructure)
-- ============================================================================
CREATE TABLE auditoriums (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,              -- e.g., "Screen 1", "VIP Hall"
    total_rows INTEGER NOT NULL,
    seats_per_row INTEGER NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 5. SEATS TABLE (Static Layout)
-- ============================================================================
CREATE TABLE seats (
    id SERIAL PRIMARY KEY,
    auditorium_id INTEGER NOT NULL REFERENCES auditoriums(id) ON DELETE CASCADE,
    row VARCHAR(10) NOT NULL,                -- e.g., "A", "B", "AA"
    number INTEGER NOT NULL,                 -- e.g., 1, 2, 3
    type VARCHAR(50) DEFAULT 'standard',     -- 'standard', 'vip', 'wheelchair'
    
    -- Ensure no duplicate seats in same auditorium (Roadmap: Data Integrity)
    UNIQUE(auditorium_id, row, number)
);

-- ============================================================================
-- 6. SHOWTIMES TABLE (Scheduling)
-- ============================================================================
CREATE TABLE showtimes (
    id SERIAL PRIMARY KEY,
    movie_id INTEGER NOT NULL REFERENCES movies(id) ON DELETE RESTRICT, -- Prevent delete if showtimes exist
    auditorium_id INTEGER NOT NULL REFERENCES auditoriums(id) ON DELETE RESTRICT,
    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ NOT NULL,
    base_price DECIMAL(10, 2) NOT NULL,      -- DECIMAL for money (NEVER use FLOAT)
    
    -- Ensure end time is after start time (Roadmap: Constraints)
    CHECK (end_time > start_time),
    
    -- Prevent overlapping showtimes in same auditorium (Complex, handled in app logic usually)
    -- But we can index for performance
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index for fast filtering by date (Roadmap: Database Indexing)
CREATE INDEX idx_showtimes_start_time ON showtimes(start_time);
CREATE INDEX idx_showtimes_movie_id ON showtimes(movie_id);

-- ============================================================================
-- 7. RESERVATIONS TABLE (Transaction Header)
-- ============================================================================
CREATE TABLE reservations (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    showtime_id INTEGER NOT NULL REFERENCES showtimes(id) ON DELETE CASCADE,
    status reservation_status NOT NULL DEFAULT 'confirmed',
    total_price DECIMAL(10, 2) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    cancelled_at TIMESTAMPTZ
);

-- Index for fetching user's reservations quickly
CREATE INDEX idx_reservations_user_id ON reservations(user_id);
CREATE INDEX idx_reservations_showtime_id ON reservations(showtime_id);

-- ============================================================================
-- 8. RESERVATION_SEATS TABLE (Transaction Details)
-- ============================================================================
CREATE TABLE reservation_seats (
    reservation_id INTEGER NOT NULL REFERENCES reservations(id) ON DELETE CASCADE,
    seat_id INTEGER NOT NULL REFERENCES seats(id) ON DELETE RESTRICT,
    showtime_id INTEGER NOT NULL REFERENCES showtimes(id) ON DELETE CASCADE, -- Denormalized for constraint
    
    -- PRIMARY KEY allows multiple seats per reservation
    PRIMARY KEY (reservation_id, seat_id),
    
    -- ⭐ CRITICAL: Prevent double booking!
    -- A seat can only be reserved once per showtime (if reservation is confirmed)
    UNIQUE(showtime_id, seat_id)
);

-- ============================================================================
-- 9. TRIGGER FOR UPDATED_AT (Automation)
-- ============================================================================
-- Automatically update 'updated_at' column on row update
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_movies_updated_at BEFORE UPDATE ON movies FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();