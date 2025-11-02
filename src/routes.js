import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { jsend } from './jsend.js';
import jwt from 'jsonwebtoken';

import db, {
  userByIdentifier, userById, insertUser, updateAvatar,
  bumpTokenVersion, deleteUserStmt, safeUnlink
} from './db.js';
import { authRequired, signTokens, hashPassword, comparePassword } from './auth.js';

const { BASE_URL } = process.env;

const router = express.Router();

const uploadDir = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_, __, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '.png');
    cb(null, `u${req.user?.id || 'anon'}_${Date.now()}${ext}`);
  }
});
const upload = multer({ storage });

function normalizeUser(u) {
  return {
    id: u.id,
    identifier: u.identifier,
    avatar_url: u.avatar_url,
    created_at: u.created_at
  };
}

router.post('/register', async (req, res) => {
  const { identifier, password } = req.body || {};
  if (!identifier || !password) {
    return res.status(400).json(jsend.fail({ message: 'identifier and password required' }));
  }
  if (userByIdentifier.get(identifier)) {
    return res.status(409).json(jsend.fail({ message: 'Identifier already registered' }));
  }
  const password_hash = await hashPassword(password);
  const info = insertUser.run({ identifier, password_hash, created_at: new Date().toISOString() });
  const user = userById.get(info.lastInsertRowid);
  const tokens = signTokens(user);
  return res.json(jsend.success({ user: normalizeUser(user), tokens }));
});

router.post('/login', async (req, res) => {
  const { identifier, password } = req.body || {};
  if (!identifier || !password) {
    return res.status(400).json(jsend.fail({ message: 'identifier and password required' }));
  }
  const user = userByIdentifier.get(identifier);
  if (!user) return res.status(401).json(jsend.fail({ message: 'Invalid credentials' }));
  const ok = await comparePassword(password, user.password_hash);
  if (!ok) return res.status(401).json(jsend.fail({ message: 'Invalid credentials' }));
  const tokens = signTokens(user);
  return res.json(jsend.success({ user: normalizeUser(user), tokens }));
});

router.post('/refresh', (req, res) => {
  const { refreshToken } = req.body || {};
  if (!refreshToken) return res.status(400).json(jsend.fail({ message: 'refreshToken required' }));
  try {
    const decoded = jwt.verify(refreshToken, process.env.JWT_SECRET);
    if (decoded.type !== 'refresh') throw new Error('not refresh');
    const user = userById.get(Number(decoded.sub));
    if (!user || user.token_version !== decoded.tv) throw new Error('invalidated');
    const tokens = signTokens(user);
    return res.json(jsend.success({ user: normalizeUser(user), tokens }));
  } catch {
    return res.status(401).json(jsend.fail({ message: 'Invalid refresh token' }));
  }
});


router.get('/me', authRequired, (req, res) => {
  res.json(jsend.success({ user: normalizeUser(req.user) }));
});

router.post('/avatar', authRequired, upload.single('avatar'), async (req, res) => {
  if (!req.file) return res.status(400).json(jsend.fail({ message: 'avatar file required' }));

  const old = req.user.avatar_url;
  if (old && old.startsWith(`${BASE_URL}/uploads/`)) {
    const filename = old.split('/uploads/')[1];
    safeUnlink(path.join(uploadDir, filename));
  }

  const url = `${BASE_URL}/uploads/${req.file.filename}`;
  updateAvatar.run(url, req.user.id);
  req.app.get('socketApi').notifyAvatarChanged(req.user.id, url);

  const user = { ...req.user, avatar_url: url };
  res.json(jsend.success({ user: normalizeUser(user) }));
});


router.delete('/user', authRequired, (req, res) => {

  const old = req.user.avatar_url;
  if (old && old.startsWith(`${BASE_URL}/uploads/`)) {
    const filename = old.split('/uploads/')[1];
    safeUnlink(path.join(uploadDir, filename));
  }

  bumpTokenVersion.run(req.user.id);
  deleteUserStmt.run(req.user.id);
  req.app.get('socketApi').disconnectUser(req.user.id);

  return res.json(jsend.success({ message: 'User fully deleted' }));
});

export default router;
