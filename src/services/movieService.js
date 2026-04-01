// src/services/movieService.js
import { query } from '../config/database.js';
import { z } from 'zod';

// ============================================================================
// VALIDATION SCHEMAS (Roadmap: Data Types & Validation)
// ============================================================================
const movieSchema = z.object({
  title: z.string().min(1, 'Title is required').max(255),
  description: z.string().optional(),
  poster_url: z.string().url('Invalid URL format').optional().or(z.literal('')),
  genre: z.string().min(1, 'Genre is required').max(100),
  duration_minutes: z.number().int().positive('Duration must be positive'),
  released_at: z.string().optional() // ISO date string
});

const updateMovieSchema = movieSchema.partial(); // All fields optional for update

// ============================================================================
// MOVIE SERVICE (Business Logic Layer)
// ============================================================================

/**
 * Create a new movie
 * @param {Object} movieData - Movie details
 * @returns {Object} - Created movie
 */
export async function createMovie(movieData) {
  // 1. Validate input (Roadmap: Data Types)
  const validated = movieSchema.parse(movieData);

  // 2. Insert into database
  const result = await query(
    `INSERT INTO movies (title, description, poster_url, genre, duration_minutes, released_at)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [
      validated.title,
      validated.description || null,
      validated.poster_url || null,
      validated.genre,
      validated.duration_minutes,
      validated.released_at || null
    ]
  );

  return result.rows[0];
}

/**
 * Get all movies with optional filtering
 * @param {Object} filters - { genre, limit, offset }
 * @returns {Array} - List of movies
 */
export async function getAllMovies(filters = {}) {
  const { genre, limit = 20, offset = 0 } = filters;

  let text = 'SELECT * FROM movies';
  const values = [];

  // Add filtering (Roadmap: Control Flow → Conditional)
  if (genre) {
    text += ' WHERE genre = $1';
    values.push(genre);
  }

  // Add pagination (Roadmap: Data Types → Numbers)
  text += ' ORDER BY created_at DESC LIMIT $' + (values.length + 1) + ' OFFSET $' + (values.length + 2);
  values.push(limit, offset);

  const result = await query(text, values);
  return result.rows;
}

/**
 * Get movie by ID
 * @param {number} movieId 
 * @returns {Object} - Movie data
 */
export async function getMovieById(movieId) {
  const result = await query(
    'SELECT * FROM movies WHERE id = $1',
    [movieId]
  );

  if (result.rows.length === 0) {
    const error = new Error('Movie not found');
    error.code = 'MOVIE_NOT_FOUND';
    throw error;
  }

  return result.rows[0];
}

/**
 * Update movie
 * @param {number} movieId 
 * @param {Object} updateData 
 * @returns {Object} - Updated movie
 */
export async function updateMovie(movieId, updateData) {
  // 1. Validate update data
  const validated = updateMovieSchema.parse(updateData);

  // 2. Check if movie exists
  const existing = await getMovieById(movieId);

  // 3. Build dynamic UPDATE query (Roadmap: Functions → Dynamic Logic)
  const fields = [];
  const values = [];
  let paramIndex = 1;

  for (const [key, value] of Object.entries(validated)) {
    if (value !== undefined) {
      fields.push(`${key} = $${paramIndex}`);
      values.push(value);
      paramIndex++;
    }
  }

  if (fields.length === 0) {
    return existing; // No fields to update
  }

  values.push(movieId);
  const text = `UPDATE movies SET ${fields.join(', ')}, updated_at = NOW() 
                WHERE id = $${paramIndex} RETURNING *`;

  const result = await query(text, values);
  return result.rows[0];
}

/**
 * Delete movie
 * @param {number} movieId 
 * @returns {void}
 */
export async function deleteMovie(movieId) {
  // 1. Check if movie exists
  await getMovieById(movieId);

  // 2. Delete (Roadmap: Exception Handling)
  await query('DELETE FROM movies WHERE id = $1', [movieId]);
}

/**
 * Get movie statistics (for admin reporting)
 * @returns {Object} - Stats
 */
export async function getMovieStats() {
  const result = await query(`
    SELECT 
      COUNT(*) as total_movies,
      COUNT(DISTINCT genre) as total_genres,
      AVG(duration_minutes)::int as avg_duration
    FROM movies
  `);
  return result.rows[0];
}