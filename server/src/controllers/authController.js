import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { repository } from '../services/repository.js';
import { httpError } from '../utils/httpError.js';

function publicUser(user) {
  return { id: user.id || String(user._id), name: user.name, email: user.email };
}

function tokenFor(user) {
  return jwt.sign({ sub: user.id || String(user._id) }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
}

export async function register(req, res) {
  const { name, email, password } = req.body;
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!normalizedEmail || !password || password.length < 6) throw httpError(400, 'Email and password of at least 6 characters are required');
  const existing = await repository.getOne('users', { email: normalizedEmail });
  if (existing) throw httpError(400, 'Email already exists');
  const user = await repository.create('users', {
    name: String(name || '').trim() || normalizedEmail.split('@')[0],
    email: normalizedEmail,
    password: await bcrypt.hash(password, 10)
  });
  res.status(201).json({ token: tokenFor(user), user: publicUser(user) });
}

export async function login(req, res) {
  const { email, password } = req.body;
  const user = await repository.getOne('users', { email: String(email || '').trim().toLowerCase() });
  if (!user || !(await bcrypt.compare(password || '', user.password))) throw httpError(401, 'Invalid login');
  res.json({ token: tokenFor(user), user: publicUser(user) });
}

export async function me(req, res) {
  res.json({ user: req.user });
}
