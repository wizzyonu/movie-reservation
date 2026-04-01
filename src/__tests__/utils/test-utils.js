// src/__tests__/utils/test-utils.js
import { query } from '../../config/database.js';
import { pool } from '../../config/database.js';

/**
 * Truncate all tables before each test (Clean State)
 */
export async function truncateTables() {
  const tables = [
    'reservation_seats',
    'reservations',
    'showtimes',
    'seats',
    'auditoriums',
    'movies',
    'users'
  ];
  
  try {
    await query(`TRUNCATE TABLE ${tables.join(', ')} RESTART IDENTITY CASCADE`);
  } catch (error) {
    // Ignore errors if tables don't exist yet
    console.warn('⚠️ Truncate warning:', error.message);
  }
}

/**
 * Close database connection after all tests
 */
export async function closeDatabase() {
  try {
    if (pool) {
      await pool.end();
    }
  } catch (error) {
    console.warn('⚠️ Close DB warning:', error.message);
  }
}