// src/services/userService.js
import { query } from '../config/database.js';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { z } from 'zod';

// ============================================================================
// VALIDATION SCHEMAS (Roadmap: Data Types & Validation)
// ============================================================================
const registerSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  role: z.enum(['user', 'admin']).optional().default('user')
});

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required')
});

// ============================================================================
// PASSWORD HASHING (Roadmap: Built-in Objects → Crypto)
// ============================================================================
const SALT_ROUNDS = 10;

export async function hashPassword(password) {
  return await bcrypt.hash(password, SALT_ROUNDS);
}

export async function verifyPassword(password, hash) {
  return await bcrypt.compare(password, hash);
}

// ============================================================================
// JWT TOKEN GENERATION (Roadmap: Asynchronous JavaScript)
// ============================================================================
export function generateToken(user) {
  const payload = {
    userId: user.id,
    email: user.email,
    role: user.role
  };

  return jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d'
  });
  
}

export function verifyToken(token) {
  try {
    return jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    throw new Error('Invalid or expired token');
  }
}

// ============================================================================
// USER SERVICE (Business Logic Layer)
// ============================================================================

/**
 * Register a new user
 * @param {Object} userData - { email, password, role }
 * @returns {Object} - User data without password
 */
export async function registerUser(userData) {
  // 1. Validate input (Roadmap: Data Types)
  const validated = registerSchema.parse(userData);

  // 2. Check if user already exists
  const existingUser = await query(
    'SELECT id FROM users WHERE email = $1',
    [validated.email]
  );

  if (existingUser.rows.length > 0) {
    const error = new Error('User already exists');
    error.code = 'USER_EXISTS';
    throw error;
  }

  // 3. Hash password (NEVER store plain text)
  const passwordHash = await hashPassword(validated.password);

  // 4. Insert user into database
  const result = await query(
    `INSERT INTO users (email, password_hash, role) 
     VALUES ($1, $2, $3) 
     RETURNING id, email, role, created_at`,
    [validated.email, passwordHash, validated.role]
  );

  // 5. Return user without password
  return result.rows[0];
}

/**
 * Login user and return JWT token
 * @param {Object} credentials - { email, password }
 * @returns {Object} - { user, token }
 */
export async function loginUser(credentials) {
  // 1. Validate input
  const validated = loginSchema.parse(credentials);

  // 2. Find user by email
  const result = await query(
    'SELECT id, email, password_hash, role FROM users WHERE email = $1',
    [validated.email]
  );

  if (result.rows.length === 0) {
    const error = new Error('Invalid email or password');
    error.code = 'INVALID_CREDENTIALS';
    throw error;
  }

  const user = result.rows[0];

  // 3. Verify password
  const isValid = await verifyPassword(validated.password, user.password_hash);

  if (!isValid) {
    const error = new Error('Invalid email or password');
    error.code = 'INVALID_CREDENTIALS';
    throw error;
  }

  // 4. Generate JWT token
  const token = generateToken(user);

  // 5. Return user (without password_hash) and token
  const { password_hash, ...userWithoutPassword } = user;
  return {
    user: userWithoutPassword,
    token
  };
}

/**
 * Get user by ID
 * @param {number} userId 
 * @returns {Object} - User data
 */
export async function getUserById(userId) {
  const result = await query(
    'SELECT id, email, role, created_at FROM users WHERE id = $1',
    [userId]
  );

  if (result.rows.length === 0) {
    const error = new Error('User not found');
    error.code = 'USER_NOT_FOUND';
    throw error;
  }

  return result.rows[0];
}