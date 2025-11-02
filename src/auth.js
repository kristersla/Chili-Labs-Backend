import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { jsend } from './jsend.js';
import db, { userById } from './db.js';

const { JWT_SECRET, ACCESS_TOKEN_TTL = '15m', REFRESH_TOKEN_TTL = '7d' } = process.env;

export function signTokens(user) {
  const payload = { sub: String(user.id), tv: user.token_version };
  const accessToken = jwt.sign(payload, JWT_SECRET, { expiresIn: ACCESS_TOKEN_TTL });
  const refreshToken = jwt.sign({ ...payload, type: 'refresh' }, JWT_SECRET, { expiresIn: REFRESH_TOKEN_TTL });
  return { accessToken, refreshToken };
}

export function authRequired(req, res, next) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (!token) return res.status(401).json(jsend.fail({ message: 'Missing Authorization header' }));

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = userById.get(Number(decoded.sub));
    if (!user) return res.status(401).json(jsend.fail({ message: 'User not found' }));
    if (user.token_version !== decoded.tv) {
      return res.status(401).json(jsend.fail({ message: 'Token invalidated' }));
    }
    req.user = user;
    next();
  } catch (e) {
    return res.status(401).json(jsend.fail({ message: 'Invalid or expired token' }));
  }
}

export async function hashPassword(pw) {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(pw, salt);
}

export async function comparePassword(pw, hash) {
  return bcrypt.compare(pw, hash);
}
