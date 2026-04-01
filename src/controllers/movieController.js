// src/controllers/movieController.js
import * as movieService from '../services/movieService.js';

/**
 * Create Movie Controller
 * POST /api/movies
 */
export async function createMovie(req, res, next) {
  try {
    const movie = await movieService.createMovie(req.body);

    res.status(201).json({
      success: true,
      message: 'Movie created successfully',
      data: movie
    });

  } catch (error) {
    // ✅ FIX 1: Check if it's a ZodError AND error.errors exists
    if (error.name === 'ZodError' && error.errors && Array.isArray(error.errors)) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: error.errors.map(e => ({ 
          field: e.path[0], 
          message: e.message 
        }))
      });
    }
    
    // ✅ FIX 2: Handle unique constraint errors (PostgreSQL)
    if (error.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'Movie already exists'
      });
    }

    // ✅ FIX 3: Log the actual error for debugging
    console.error('❌ Create Movie Error:', {
      name: error.name,
      message: error.message,
      stack: error.stack
    });

    // Pass to global error handler
    next(error);
  }
  
}

/**
 * Get All Movies Controller
 * GET /api/movies
 */
export async function getAllMovies(req, res, next) {
  try {
    const { genre, limit, offset } = req.query;
    const movies = await movieService.getAllMovies({
      genre,
      limit: limit ? parseInt(limit, 10) : 20,
      offset: offset ? parseInt(offset, 10) : 0
    });

    res.status(200).json({
      success: true,
      count: movies.length,
      data: movies
    });

  } catch (error) {
    next(error);
  }
}

/**
 * Get Single Movie Controller
 * GET /api/movies/:id
 */
export async function getMovie(req, res, next) {
  try {
    const movie = await movieService.getMovieById(req.params.id);

    res.status(200).json({
      success: true,
      data: movie
    });

  } catch (error) {
    if (error.code === 'MOVIE_NOT_FOUND') {
      return res.status(404).json({
        success: false,
        message: error.message
      });
    }
    next(error);
  }
}

/**
 * Update Movie Controller
 * PUT /api/movies/:id
 */
export async function updateMovie(req, res, next) {
  try {
    const movie = await movieService.updateMovie(req.params.id, req.body);

    res.status(200).json({
      success: true,
      message: 'Movie updated successfully',
      data: movie
    });

  } catch (error) {
    if (error.name === 'ZodError') {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: error.errors.map(e => ({ field: e.path[0], message: e.message }))
      });
    }
    if (error.code === 'MOVIE_NOT_FOUND') {
      return res.status(404).json({
        success: false,
        message: error.message
      });
    }
    next(error);
  }
}

/**
 * Delete Movie Controller
 * DELETE /api/movies/:id
 */
export async function deleteMovie(req, res, next) {
  try {
    await movieService.deleteMovie(req.params.id);

    res.status(200).json({
      success: true,
      message: 'Movie deleted successfully'
    });

  } catch (error) {
    if (error.code === 'MOVIE_NOT_FOUND') {
      return res.status(404).json({
        success: false,
        message: error.message
      });
    }
    next(error);
  }
}

/**
 * Get Movie Statistics Controller (Admin Only)
 * GET /api/movies/stats
 */
export async function getMovieStats(req, res, next) {
  try {
    const stats = await movieService.getMovieStats();

    res.status(200).json({
      success: true,
      data: stats
    });

  } catch (error) {
    next(error);
  }
}