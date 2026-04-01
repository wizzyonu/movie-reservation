// src/middleware/errorMiddleware.js

export function errorHandler(err, req, res, next) {
  // Log error for debugging (Roadmap: Debugging)
  console.error('Error:', {
    message: err.message,
    name: err.name,
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined
  });

  // Default error response
  let statusCode = 500;
  let message = err.message || 'Internal server error';

  // Zod validation errors (Roadmap: Data Types → Validation)
  if (err.name === 'ZodError') {
    statusCode = 400;
    message = 'Validation failed';
  }

  // Custom error codes
  if (err.code) {
    switch (err.code) {
      case 'USER_EXISTS':
        statusCode = 409;
        message = err.message;
        break;
      case 'INVALID_CREDENTIALS':
        statusCode = 401;
        message = err.message;
        break;
      case 'MOVIE_NOT_FOUND':
        statusCode = 404;
        message = err.message;
        break;
      case 'SHOWTIME_NOT_FOUND':
        statusCode = 404;
        message = err.message;
        break;
      case 'SEAT_UNAVAILABLE':
        statusCode = 409;
        message = err.message;
        break;
    }
  }

  // Return error response
  res.status(statusCode).json({
    success: false,
    message,
    ...(process.env.NODE_ENV === 'development' && { 
      stack: err.stack,
      name: err.name 
    })
  });
}

export function notFoundHandler(req, res, next) {
  res.status(404).json({
    success: false,
    message: `Route ${req.originalUrl} not found`
  });
}