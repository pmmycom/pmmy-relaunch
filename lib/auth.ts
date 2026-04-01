import bcryptjs from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';
const JWT_EXPIRY = '7d'; // 7 days

export interface JWTPayload {
  vendorId: string;
  email: string;
  iat?: number;
  exp?: number;
}

/**
 * Hash a password using bcrypt
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = await bcryptjs.genSalt(10);
  return bcryptjs.hash(password, salt);
}

/**
 * Compare a plain text password with a hashed password
 */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcryptjs.compare(password, hash);
}

/**
 * Generate a JWT token for a vendor
 */
export function generateJWT(vendorId: string, email: string): string {
  const payload: JWTPayload = {
    vendorId,
    email,
  };

  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: JWT_EXPIRY,
  });
}

/**
 * Verify and decode a JWT token
 */
export function verifyJWT(token: string): JWTPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as JWTPayload;
  } catch (error) {
    return null;
  }
}

/**
 * Generate a secure token for email verification or password reset
 */
export function generateVerificationToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * Validate a verification token (check format)
 */
export function isValidVerificationToken(token: string): boolean {
  return /^[a-f0-9]{64}$/.test(token);
}

/**
 * Get JWT secret (for debugging/testing only)
 */
export function getJWTSecret(): string {
  return JWT_SECRET;
}

/**
 * Extract JWT from Authorization header
 */
export function extractJWTFromHeader(authHeader?: string): string | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  return authHeader.slice(7);
}

/**
 * Generate a random coupon code
 */
export function generateCouponCode(businessName: string): string {
  const initials = businessName
    .trim()
    .split(/\s+/)
    .map((w) => w[0] || '')
    .join('')
    .toUpperCase()
    .slice(0, 2)
    .padEnd(2, 'X');

  const suffix = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `PMMY-${initials}${suffix}`;
}
