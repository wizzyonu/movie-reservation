// src/controllers/authController.js
import * as userService from '../services/userService.js';

/**
 * Register Controller
 * POST /api/auth/register
 */
export async function register(req, res, next) {
  try {
    const { email, password, role } = req.body;
    const user = await userService.registerUser({ email, password, role });

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      data: { user }  // ✅ ADD "data:" key
    });

  } catch (error) {
    // ✅ Zod validation errors
    if (error.name === 'ZodError') {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: error.errors?.map(e => ({ 
          field: e.path?.[0] || 'unknown', 
          message: e.message 
        })) || []
      });
    }

    // ✅ Custom errors
    if (error.code === 'USER_EXISTS') {
      return res.status(409).json({
        success: false,
        message: error.message
      });
    }

    next(error);
  }
}

/**
 * Login Controller
 * POST /api/auth/login
 */
export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const { user, token } = await userService.loginUser({ email, password });

    res.status(200).json({
      success: true,
      message: 'Login successful',
      data: { user, token }  //  ADD "data:" key
    });

  } catch (error) {
    //  Zod validation errors
    if (error.name === 'ZodError') {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: error.errors?.map(e => ({ 
          field: e.path?.[0] || 'unknown', 
          message: e.message 
        })) || []
      });
    }

    // Invalid credentials
    if (error.code === 'INVALID_CREDENTIALS') {
      return res.status(401).json({
        success: false,
        message: error.message
      });
    }

    next(error);
  }
}

/**
 * Get Current User Controller
 * GET /api/auth/me
 */
export async function getMe(req, res, next) {
  try {
    const user = await userService.getUserById(req.user.userId);

    res.status(200).json({
      success: true,
      data: { user }  // ADD "data:" key
    });

  } catch (error) {
    if (error.code === 'USER_NOT_FOUND') {
      return res.status(404).json({
        success: false,
        message: error.message
      });
    }
    next(error);
  }
}