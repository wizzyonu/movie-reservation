// src/services/showtimeService.js
import { query } from '../config/database.js';
import { z } from 'zod';

// ============================================================================
// VALIDATION SCHEMAS (Roadmap: Data Types & Validation)
// ============================================================================
const showtimeSchema = z.object({
  movie_id: z.number().int().positive('Movie ID must be positive'),
  auditorium_id: z.number().int().positive('Auditorium ID must be positive'),
  start_time: z.string().refine(
    (val) => !isNaN(Date.parse(val)),
    'Invalid date format. Use ISO 8601 (e.g., 2026-01-20T14:00:00Z)'
  ),
  base_price: z.number().positive('Price must be positive')
});

const updateShowtimeSchema = showtimeSchema.partial();

// ============================================================================
// HELPER FUNCTIONS (Roadmap: Functions → Pure Functions)
// ============================================================================

/**
 * Calculate end time based on movie duration + cleanup buffer
 * @param {number} movieId 
 * @param {Date} startTime 
 * @returns {Promise<Date>}
 */
async function calculateEndTime(movieId, startTime) {
  // Fetch movie duration
  const movieResult = await query(
    'SELECT duration_minutes FROM movies WHERE id = $1',
    [movieId]
  );

  if (movieResult.rows.length === 0) {
    const error = new Error('Movie not found');
    error.code = 'MOVIE_NOT_FOUND';
    throw error;
  }

  const duration = movieResult.rows[0].duration_minutes;
  const cleanupBuffer = 15; // minutes between showtimes

  // Roadmap: Built-in Objects → Date
  const endTime = new Date(startTime.getTime() + (duration + cleanupBuffer) * 60000);
  return endTime;
}

/**
 * Check for overlapping showtimes in same auditorium
 * @param {number} auditoriumId 
 * @param {Date} startTime 
 * @param {Date} endTime 
 * @param {number} excludeShowtimeId (for updates)
 * @returns {Promise<boolean>}
 */
async function checkOverlap(auditoriumId, startTime, endTime, excludeShowtimeId = null) {
  let text = `
    SELECT id FROM showtimes
    WHERE auditorium_id = $1
    AND start_time < $2
    AND end_time > $3
  `;
  const values = [auditoriumId, endTime, startTime];

  if (excludeShowtimeId) {
    text += ' AND id != $4';
    values.push(excludeShowtimeId);
  }

  const result = await query(text, values);
  return result.rows.length > 0;
}

// ============================================================================
// SHOWTIME SERVICE (Business Logic Layer)
// ============================================================================

/**
 * Create a new showtime
 * @param {Object} data - Showtime details
 * @returns {Object} - Created showtime
 */
export async function createShowtime(data) {
  // 1. Validate input (Roadmap: Data Types)
  const validated = showtimeSchema.parse(data);

  // 2. Convert start_time to Date object
  const startTime = new Date(validated.start_time);

  // 3. Business Rule: Prevent past showtimes
  if (startTime < new Date()) {
    const error = new Error('Showtime cannot be scheduled in the past');
    error.code = 'INVALID_SCHEDULE';
    throw error;
  }

  // 4. Calculate end time
  const endTime = await calculateEndTime(validated.movie_id, startTime);

  // 5. Check for overlapping showtimes (Critical Business Logic)
  const hasOverlap = await checkOverlap(validated.auditorium_id, startTime, endTime);
  if (hasOverlap) {
    const error = new Error('Showtime overlaps with existing screening in this auditorium');
    error.code = 'SCHEDULE_CONFLICT';
    throw error;
  }

  // 6. Insert into database (Roadmap: Asynchronous JavaScript)
  const result = await query(
    `INSERT INTO showtimes (movie_id, auditorium_id, start_time, end_time, base_price)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [validated.movie_id, validated.auditorium_id, startTime, endTime, validated.base_price]
  );

  return result.rows[0];
}

/**
 * Get all showtimes with optional date filter
 * @param {Object} filters - { date, movie_id, auditorium_id }
 * @returns {Array}
 */
export async function getAllShowtimes(filters = {}) {
  const { date, movie_id, auditorium_id } = filters;

  let text = `
    SELECT s.*, m.title as movie_title, m.genre, a.name as auditorium_name
    FROM showtimes s
    JOIN movies m ON s.movie_id = m.id
    JOIN auditoriums a ON s.auditorium_id = a.id
  `;
  const values = [];
  const conditions = [];

  // Roadmap: Control Flow → Conditional
  if (date) {
    const start = new Date(date);
    start.setHours(0, 0, 0, 0);
    const end = new Date(date);
    end.setHours(23, 59, 59, 999);
    conditions.push('s.start_time >= $' + (values.length + 1));
    values.push(start);
    conditions.push('s.start_time <= $' + (values.length + 1));
    values.push(end);
  }

  if (movie_id) {
    conditions.push('s.movie_id = $' + (values.length + 1));
    values.push(movie_id);
  }

  if (auditorium_id) {
    conditions.push('s.auditorium_id = $' + (values.length + 1));
    values.push(auditorium_id);
  }

  if (conditions.length > 0) {
    text += ' WHERE ' + conditions.join(' AND ');
  }

  text += ' ORDER BY s.start_time ASC';

  const result = await query(text, values);
  return result.rows;
}

/**
 * Get showtime by ID
 * @param {number} showtimeId 
 * @returns {Object}
 */
export async function getShowtimeById(showtimeId) {
  const result = await query(
    `SELECT s.*, m.title as movie_title, m.genre, a.name as auditorium_name
     FROM showtimes s
     JOIN movies m ON s.movie_id = m.id
     JOIN auditoriums a ON s.auditorium_id = a.id
     WHERE s.id = $1`,
    [showtimeId]
  );

  if (result.rows.length === 0) {
    const error = new Error('Showtime not found');
    error.code = 'SHOWTIME_NOT_FOUND';
    throw error;
  }

  return result.rows[0];
}

/**
 * Update showtime
 * @param {number} showtimeId 
 * @param {Object} updateData 
 * @returns {Object}
 */
export async function updateShowtime(showtimeId, updateData) {
  const validated = updateShowtimeSchema.parse(updateData);

  // Get existing showtime
  const existing = await getShowtimeById(showtimeId);

  // Build dynamic update (Roadmap: Functions → Dynamic Logic)
  const fields = [];
  const values = [];
  let paramIndex = 1;

  // If movie_id changes, recalculate end time
  if (validated.movie_id || validated.start_time) {
    const movieId = validated.movie_id || existing.movie_id;
    const startTime = validated.start_time ? new Date(validated.start_time) : new Date(existing.start_time);
    const endTime = await calculateEndTime(movieId, startTime);
    
    if (validated.start_time) {
      fields.push(`start_time = $${paramIndex}`);
      values.push(startTime);
      paramIndex++;
    }
    fields.push(`end_time = $${paramIndex}`);
    values.push(endTime);
    paramIndex++;
  }

  // Other fields
  for (const [key, value] of Object.entries(validated)) {
    if (key !== 'movie_id' && key !== 'start_time' && value !== undefined) {
      fields.push(`${key} = $${paramIndex}`);
      values.push(value);
      paramIndex++;
    }
  }

  if (fields.length === 0) {
    return existing;
  }

  values.push(showtimeId);
  const text = `UPDATE showtimes SET ${fields.join(', ')}, updated_at = NOW() 
                WHERE id = $${paramIndex} RETURNING *`;

  const result = await query(text, values);
  return result.rows[0];
}

/**
 * Delete showtime
 * @param {number} showtimeId 
 * @returns {void}
 */
export async function deleteShowtime(showtimeId) {
  await getShowtimeById(showtimeId);
  await query('DELETE FROM showtimes WHERE id = $1', [showtimeId]);
}

/**
 * Get seat availability for a showtime
 * @param {number} showtimeId 
 * @returns {Array}
 */
export async function getSeatAvailability(showtimeId) {
  // Verify showtime exists
  await getShowtimeById(showtimeId);

  // Get all seats in the auditorium
  const allSeats = await query(`
    SELECT s.id, s.row, s.number, s.type
    FROM seats s
    JOIN showtimes sh ON s.auditorium_id = sh.auditorium_id
    WHERE sh.id = $1
    ORDER BY s.row, s.number
  `, [showtimeId]);

  // Get booked seats (Roadmap: Working with APIs → SQL JOIN)
  const booked = await query(`
    SELECT rs.seat_id
    FROM reservation_seats rs
    JOIN reservations r ON rs.reservation_id = r.id
    WHERE rs.showtime_id = $1 AND r.status != 'cancelled'
  `, [showtimeId]);

  const bookedIds = new Set(booked.rows.map(r => r.seat_id));

  // Roadmap: Arrays → Array Methods
  return allSeats.rows.map(seat => ({
    id: seat.id,
    row: seat.row,
    number: seat.number,
    type: seat.type,
    is_available: !bookedIds.has(seat.id)
  }));
}