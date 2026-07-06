import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { repository } from '../services/repository.js';
import { httpError } from '../utils/httpError.js';

export async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!token) throw httpError(401, 'Invalid token');
    const payload = jwt.verify(token, env.jwtSecret);
    const user = await repository.getById('users', payload.sub);
    if (!user) throw httpError(401, 'Invalid token');
    req.user = { id: user.id || String(user._id), name: user.name, email: user.email };
    next();
  } catch {
    next(httpError(401, 'Invalid token'));
  }
}
