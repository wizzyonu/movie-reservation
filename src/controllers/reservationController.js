// src/controllers/reservationController.js
import * as reservationService from '../services/reservationService.js';

/**
 * Create Reservation Controller
 * POST /api/reservations
 */
export async function createReservation(req, res, next) {
  try {
    // req.user is set by authenticate middleware
    const userId = req.user.userId;
    const { showtime_id, seat_ids } = req.body;

    const result = await reservationService.createReservation(userId, {
      showtime_id,
      seat_ids
    });

    res.status(201).json({
      success: true,
      message: 'Reservation created successfully',
       result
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
    if (error.code === 'SEAT_UNAVAILABLE') {
      return res.status(409).json({ success: false, message: error.message });
    }
    if (error.code === 'SHOWTIME_NOT_FOUND') {
      return res.status(404).json({ success: false, message: error.message });
    }

    next(error);
  }
}

/**
 * Get User's Reservations Controller
 * GET /api/reservations
 */
export async function getUserReservations(req, res, next) {
  try {
    const userId = req.user.userId;
    const reservations = await reservationService.getUserReservations(userId);

    res.status(200).json({
      success: true,
      count: reservations.length,
       reservations
    });

  } catch (error) {
    next(error);
  }
}

/**
 * Get Single Reservation Controller
 * GET /api/reservations/:id
 */
export async function getReservation(req, res, next) {
  try {
    const userId = req.user.userId;
    const reservation = await reservationService.getReservationById(
      req.params.id,
      userId
    );

    res.status(200).json({
      success: true,
       reservation
    });

  } catch (error) {
    if (error.code === 'RESERVATION_NOT_FOUND') {
      return res.status(404).json({ success: false, message: error.message });
    }
    next(error);
  }
}

/**
 * Cancel Reservation Controller
 * DELETE /api/reservations/:id
 */
export async function cancelReservation(req, res, next) {
  try {
    const userId = req.user.userId;
    const result = await reservationService.cancelReservation(
      req.params.id,
      userId
    );

    res.status(200).json({
      success: true,
       result
    });

  } catch (error) {
    if (error.code === 'RESERVATION_NOT_FOUND') {
      return res.status(404).json({ success: false, message: error.message });
    }
    if (error.code === 'CANNOT_CANCEL_PAST') {
      return res.status(400).json({ success: false, message: error.message });
    }
    if (error.code === 'ALREADY_CANCELLED') {
      return res.status(409).json({ success: false, message: error.message });
    }
    next(error);
  }
}

/**
 * Admin: Get All Reservations Controller
 * GET /api/admin/reservations
 */
export async function getAllReservations(req, res, next) {
  try {
    const reservations = await reservationService.getAllReservations();

    res.status(200).json({
      success: true,
      count: reservations.length,
       reservations
    });

  } catch (error) {
    next(error);
  }
}

/**
 * Admin: Get Revenue Report Controller
 * GET /api/admin/reports/revenue
 */
export async function getRevenueReport(req, res, next) {
  try {
    const report = await reservationService.getRevenueReport();

    res.status(200).json({
      success: true,
       report
    });

  } catch (error) {
    next(error);
  }
}