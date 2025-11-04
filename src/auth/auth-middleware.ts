import http from 'http';
import { JWTService } from './jwt.js';

/**
 * JWT Authentication middleware for HTTP requests
 */
export function authenticateJWT(req: http.IncomingMessage, res: http.ServerResponse): { userId: string; email: string } | null {
  const authHeader = req.headers.authorization;
  const token = JWTService.extractTokenFromHeader(authHeader);

  if (!token) {
    sendUnauthorized(res, 'No token provided');
    return null;
  }

  const payload = JWTService.verifyToken(token);

  if (!payload) {
    sendUnauthorized(res, 'Invalid or expired token');
    return null;
  }

  if (payload.type !== 'access') {
    sendUnauthorized(res, 'Invalid token type');
    return null;
  }

  return {
    userId: payload.userId,
    email: payload.email,
  };
}

/**
 * Send 401 Unauthorized response
 */
function sendUnauthorized(res: http.ServerResponse, message: string) {
  res.writeHead(401, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({
    error: 'Unauthorized',
    message,
  }));
}

/**
 * Check if request uses JWT authentication
 */
export function isJWTAuth(req: http.IncomingMessage): boolean {
  const authHeader = req.headers.authorization;
  return authHeader?.startsWith('Bearer ') || false;
}

/**
 * Check if request uses legacy header authentication
 */
export function isLegacyAuth(req: http.IncomingMessage): boolean {
  return !!(req.headers['x-user-id'] && req.headers['x-api-key']);
}
