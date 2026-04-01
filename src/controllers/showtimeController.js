// src/controllers/showtimeController.js
import * as showtimeService from '../services/showtimeService.js';

/**
 * Create Showtime Controller
 * POST /api/showtimes
 */
export async function createShowtime(req, res, next) {
  try {
    const showtime = await showtimeService.createShowtime(req.body);

    res.status(201).json({
      success: true,
      message: 'Showtime created successfully',
       showtime
    });

  } catch (error) {
    // Zod validation errors
    if (error.name === 'ZodError') {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: error.errors.map(e => ({ field: e.path[0], message: e.message }))
      });
    }

    // Business logic errors
    if (error.code === 'MOVIE_NOT_FOUND') {
      return res.status(404).json({ success: false, message: error.message });
    }
    if (error.code === 'SCHEDULE_CONFLICT') {
      return res.status(409).json({ success: false, message: error.message });
    }
    if (error.code === 'INVALID_SCHEDULE') {
      return res.status(400).json({ success: false, message: error.message });
    }

    next(error);
  }
}

/**
 * Get All Showtimes Controller
 * GET /api/showtimes
 */
export async function getAllShowtimes(req, res, next) {
  try {
    const { date, movie_id, auditorium_id } = req.query;
    const showtimes = await showtimeService.getAllShowtimes({
      date,
      movie_id: movie_id ? parseInt(movie_id, 10) : undefined,
      auditorium_id: auditorium_id ? parseInt(auditorium_id, 10) : undefined
    });

    res.status(200).json({
      success: true,
      count: showtimes.length,
       showtimes
    });

  } catch (error) {
    next(error);
  }
}

/**
 * Get Single Showtime Controller
 * GET /api/showtimes/:id
 */
export async function getShowtime(req, res, next) {
  try {
    const showtime = await showtimeService.getShowtimeById(req.params.id);

    res.status(200).json({
      success: true,
       showtime
    });

  } catch (error) {
    if (error.code === 'SHOWTIME_NOT_FOUND') {
      return res.status(404).json({ success: false, message: error.message });
    }
    next(error);
  }
}

/**
 * Get Seat Availability Controller
 * GET /api/showtimes/:id/seats
 */
export async function getSeatAvailability(req, res, next) {
  try {
    const seats = await showtimeService.getSeatAvailability(req.params.id);

    res.status(200).json({
      success: true,
      count: seats.length,
      available: seats.filter(s => s.is_available).length,
       seats
    });

  } catch (error) {
    if (error.code === 'SHOWTIME_NOT_FOUND') {
      return res.status(404).json({ success: false, message: error.message });
    }
    next(error);
  }
}

/**
 * Update Showtime Controller
 * PUT /api/showtimes/:id
 */
export async function updateShowtime(req, res, next) {
  try {
    const showtime = await showtimeService.updateShowtime(req.params.id, req.body);

    res.status(200).json({
      success: true,
      message: 'Showtime updated successfully',
       showtime
    });

  } catch (error) {
    if (error.name === 'ZodError') {
      return res.status(400).json({ success: false, message: 'Validation failed', errors: error.errors });
    }
    if (error.code === 'SHOWTIME_NOT_FOUND') {
      return res.status(404).json({ success: false, message: error.message });
    }
    if (error.code === 'SCHEDULE_CONFLICT') {
      return res.status(409).json({ success: false, message: error.message });
    }
    next(error);
  }
}

/**
 * Delete Showtime Controller
 * DELETE /api/showtimes/:id
 */
export async function deleteShowtime(req, res, next) {
  try {
    await showtimeService.deleteShowtime(req.params.id);

    res.status(200).json({
      success: true,
      message: 'Showtime deleted successfully'
    });

  } catch (error) {
    if (error.code === 'SHOWTIME_NOT_FOUND') {
      return res.status(404).json({ success: false, message: error.message });
    }
    next(error);
  }
}