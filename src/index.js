// src/index.js
import express from 'express';

// Auth imports
import { register, login, getMe } from './controllers/authController.js';

// Movie imports
import {
  createMovie,
  getAllMovies,
  getMovie,
  updateMovie,
  deleteMovie,
  getMovieStats
} from './controllers/movieController.js';

// Showtime imports
import {
  createShowtime,
  getAllShowtimes,
  getShowtime,
  getSeatAvailability,
  updateShowtime,
  deleteShowtime
} from './controllers/showtimeController.js';

// Reservation imports
import {
  createReservation,
  getUserReservations,
  getReservation,
  cancelReservation,
  getAllReservations,
  getRevenueReport
} from './controllers/reservationController.js';

// Middleware imports
import { authenticate, authorize } from './middleware/authMiddleware.js';
import { errorHandler, notFoundHandler } from './middleware/errorMiddleware.js';

const app = express();
const PORT = process.env.PORT || 3000;

// ============================================================================
// MIDDLEWARE
// ============================================================================
app.use(express.json());

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ============================================================================
// PUBLIC ROUTES
// ============================================================================
app.post('/api/auth/register', register);
app.post('/api/auth/login', login);

// Movie routes (Public)
app.get('/api/movies', getAllMovies);
app.get('/api/movies/:id', getMovie);

// Showtime routes (Public)
app.get('/api/showtimes', getAllShowtimes);
app.get('/api/showtimes/:id', getShowtime);
app.get('/api/showtimes/:id/seats', getSeatAvailability);

// ============================================================================
// PROTECTED ROUTES
// ============================================================================
app.get('/api/auth/me', authenticate, getMe);

// Reservation routes (Protected)
app.post('/api/reservations', authenticate, createReservation);
app.get('/api/reservations', authenticate, getUserReservations);
app.get('/api/reservations/:id', authenticate, getReservation);
app.delete('/api/reservations/:id', authenticate, cancelReservation);

// Admin-only routes
app.post('/api/movies', authenticate, authorize('admin'), createMovie);
app.put('/api/movies/:id', authenticate, authorize('admin'), updateMovie);
app.delete('/api/movies/:id', authenticate, authorize('admin'), deleteMovie);
app.get('/api/movies/stats', authenticate, authorize('admin'), getMovieStats);

app.post('/api/showtimes', authenticate, authorize('admin'), createShowtime);
app.put('/api/showtimes/:id', authenticate, authorize('admin'), updateShowtime);
app.delete('/api/showtimes/:id', authenticate, authorize('admin'), deleteShowtime);

app.get('/api/admin/reservations', authenticate, authorize('admin'), getAllReservations);
app.get('/api/admin/reports/revenue', authenticate, authorize('admin'), getRevenueReport);

app.get('/api/admin/dashboard', authenticate, authorize('admin'), (req, res) => {
  res.json({
    success: true,
    message: 'Welcome, Admin!',
    user: req.user
  });
});

// ============================================================================
// ERROR HANDLING (Must be last)
// ============================================================================
app.use(notFoundHandler);
app.use(errorHandler);

// ============================================================================
// EXPORT (for testing)
// ============================================================================
export { app };
export default app;

// NO startServer() call here - that's in server.js