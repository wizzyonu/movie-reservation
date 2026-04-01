// src/services/reservationService.js
import pool  from '../config/database.js'; // Need direct pool for transactions
import { query } from '../config/database.js';
import { z } from 'zod';

// ============================================================================
// VALIDATION SCHEMAS (Roadmap: Data Types & Validation)
// ============================================================================
const reservationSchema = z.object({
  showtime_id: z.number().int().positive('Showtime ID must be positive'),
  seat_ids: z.array(z.number().int().positive()).min(1, 'At least one seat required'),
});

// ============================================================================
// RESERVATION SERVICE (Business Logic Layer)
// ============================================================================

/**
 * Create Reservation with Transaction (CRITICAL: Prevents Double Booking)
 * @param {number} userId 
 * @param {Object} data - { showtime_id, seat_ids }
 * @returns {Object} - Reservation details
 */
export async function createReservation(userId, data) {
  // 1. Validate input (Roadmap: Data Types)
  const validated = reservationSchema.parse(data);
  const client = await pool.connect(); // Get dedicated connection for transaction

  try {
    // 2. START TRANSACTION (Roadmap: Asynchronous JavaScript)
    await client.query('BEGIN');

    // 3. LOCK THE SHOWTIME ROW (Prevent concurrent modifications)
    // FOR UPDATE locks the row until transaction completes
    await client.query(
      'SELECT id FROM showtimes WHERE id = $1 FOR UPDATE',
      [validated.showtime_id]
    );

    // 4. CHECK SEAT AVAILABILITY (Inside Transaction)
    // Lock the reservation_seats rows to prevent concurrent bookings
    const bookedCheck = await client.query(`
      SELECT rs.seat_id, r.status
      FROM reservation_seats rs
      JOIN reservations r ON rs.reservation_id = r.id
      WHERE rs.showtime_id = $1 
      AND rs.seat_id = ANY($2)
      AND r.status != 'cancelled'
      FOR UPDATE
    `, [validated.showtime_id, validated.seat_ids]);

    if (bookedCheck.rows.length > 0) {
      const bookedSeats = bookedCheck.rows.map(r => r.seat_id);
      const error = new Error(`Seats ${bookedSeats.join(', ')} are already booked`);
      error.code = 'SEAT_UNAVAILABLE';
      throw error; // This will trigger ROLLBACK
    }

    // 5. GET SHOWTIME PRICE
    const priceResult = await client.query(
      'SELECT base_price FROM showtimes WHERE id = $1',
      [validated.showtime_id]
    );

    if (priceResult.rows.length === 0) {
      const error = new Error('Showtime not found');
      error.code = 'SHOWTIME_NOT_FOUND';
      throw error;
    }

    const basePrice = parseFloat(priceResult.rows[0].base_price);
    const totalPrice = basePrice * validated.seat_ids.length;

    // 6. CREATE RESERVATION (Roadmap: Working with APIs → SQL INSERT)
    const resResult = await client.query(`
      INSERT INTO reservations (user_id, showtime_id, total_price, status)
      VALUES ($1, $2, $3, 'confirmed')
      RETURNING id, created_at
    `, [userId, validated.showtime_id, totalPrice]);

    const reservationId = resResult.rows[0].id;

    // 7. LINK SEATS TO RESERVATION
    // Build values for bulk insert (Roadmap: Arrays → Array Methods)
    const seatValues = validated.seat_ids
      .map((seatId, index) => `($1, ${seatId}, $2)`)
      .join(',');

    await client.query(`
      INSERT INTO reservation_seats (reservation_id, seat_id, showtime_id)
      VALUES ${seatValues}
    `, [reservationId, validated.showtime_id]);

    // 8. COMMIT TRANSACTION (All operations succeeded)
    await client.query('COMMIT');

    // 9. Return reservation details
    return {
      reservationId,
      totalPrice,
      seatCount: validated.seat_ids.length,
      bookedAt: resResult.rows[0].created_at
    };

  } catch (error) {
    // 10. ROLLBACK on any error (Roadmap: Exception Handling → try/catch)
    await client.query('ROLLBACK');
    throw error; // Re-throw for controller to handle

  } finally {
    // 11. Release connection back to pool (Roadmap: Memory Management)
    client.release();
  }
}

/**
 * Get User's Reservations
 * @param {number} userId 
 * @returns {Array}
 */
export async function getUserReservations(userId) {
  const result = await query(`
    SELECT 
      r.id,
      r.total_price,
      r.status,
      r.created_at,
      m.title as movie_title,
      s.start_time,
      s.end_time,
      a.name as auditorium_name,
      ARRAY_AGG(seat.row || seat.number) as seats
    FROM reservations r
    JOIN showtimes s ON r.showtime_id = s.id
    JOIN movies m ON s.movie_id = m.id
    JOIN auditoriums a ON s.auditorium_id = a.id
    JOIN reservation_seats rs ON r.id = rs.reservation_id
    JOIN seats seat ON rs.seat_id = seat.id
    WHERE r.user_id = $1
    GROUP BY r.id, m.title, s.start_time, s.end_time, a.name
    ORDER BY r.created_at DESC
  `, [userId]);

  return result.rows;
}

/**
 * Cancel Reservation (Only upcoming, not past showtimes)
 * @param {number} reservationId 
 * @param {number} userId 
 * @returns {Object}
 */
export async function cancelReservation(reservationId, userId) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // 1. Verify reservation exists and belongs to user
    const resResult = await client.query(`
      SELECT r.*, s.start_time 
      FROM reservations r
      JOIN showtimes s ON r.showtime_id = s.id
      WHERE r.id = $1 AND r.user_id = $2
      FOR UPDATE
    `, [reservationId, userId]);

    if (resResult.rows.length === 0) {
      const error = new Error('Reservation not found');
      error.code = 'RESERVATION_NOT_FOUND';
      throw error;
    }

    const reservation = resResult.rows[0];

    // 2. Business Rule: Cannot cancel past showtimes
    if (new Date(reservation.start_time) < new Date()) {
      const error = new Error('Cannot cancel past showtimes');
      error.code = 'CANNOT_CANCEL_PAST';
      throw error;
    }

    // 3. Business Rule: Cannot cancel already cancelled reservations
    if (reservation.status === 'cancelled') {
      const error = new Error('Reservation already cancelled');
      error.code = 'ALREADY_CANCELLED';
      throw error;
    }

    // 4. Update status to cancelled (Soft Delete)
    await client.query(`
      UPDATE reservations 
      SET status = 'cancelled', cancelled_at = NOW()
      WHERE id = $1
      RETURNING *
    `, [reservationId]);

    await client.query('COMMIT');

    return { success: true, message: 'Reservation cancelled successfully' };

  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Get Reservation by ID (with seat details)
 * @param {number} reservationId 
 * @param {number} userId 
 * @returns {Object}
 */
export async function getReservationById(reservationId, userId) {
  const result = await query(`
    SELECT 
      r.id,
      r.total_price,
      r.status,
      r.created_at,
      m.title as movie_title,
      s.start_time,
      s.end_time,
      a.name as auditorium_name,
      ARRAY_AGG(seat.row || seat.number ORDER BY seat.row, seat.number) as seats
    FROM reservations r
    JOIN showtimes s ON r.showtime_id = s.id
    JOIN movies m ON s.movie_id = m.id
    JOIN auditoriums a ON s.auditorium_id = a.id
    JOIN reservation_seats rs ON r.id = rs.reservation_id
    JOIN seats seat ON rs.seat_id = seat.id
    WHERE r.id = $1 AND r.user_id = $2
    GROUP BY r.id, m.title, s.start_time, s.end_time, a.name
  `, [reservationId, userId]);

  if (result.rows.length === 0) {
    const error = new Error('Reservation not found');
    error.code = 'RESERVATION_NOT_FOUND';
    throw error;
  }

  return result.rows[0];
}

/**
 * Admin: Get All Reservations (for reporting)
 * @returns {Array}
 */
export async function getAllReservations() {
  const result = await query(`
    SELECT 
      r.id,
      u.email as user_email,
      m.title as movie_title,
      s.start_time,
      r.total_price,
      r.status,
      r.created_at
    FROM reservations r
    JOIN users u ON r.user_id = u.id
    JOIN showtimes s ON r.showtime_id = s.id
    JOIN movies m ON s.movie_id = m.id
    ORDER BY r.created_at DESC
  `);

  return result.rows;
}

/**
 * Admin: Get Revenue Report
 * @returns {Object}
 */
export async function getRevenueReport() {
  const result = await query(`
    SELECT 
      COUNT(*) as total_reservations,
      SUM(total_price) as total_revenue,
      AVG(total_price)::decimal(10,2) as avg_reservation_value,
      COUNT(DISTINCT user_id) as unique_customers
    FROM reservations
    WHERE status = 'confirmed'
  `);

  return result.rows[0];
}