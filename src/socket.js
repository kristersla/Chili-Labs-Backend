import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { userById } from './db.js';

const { JWT_SECRET } = process.env;

export function attachSocket(server) {
  const io = new Server(server, {
    cors: { origin: true, credentials: true }
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token || socket.handshake.query?.token;
    if (!token) return next(new Error('Missing token'));
    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      const user = userById.get(Number(decoded.sub));
      if (!user) return next(new Error('User not found'));
      if (user.token_version !== decoded.tv) return next(new Error('Token invalidated'));
      socket.data.userId = user.id;
      next();
    } catch (e) {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const uid = socket.data.userId;
    socket.join(`user:${uid}`);

    socket.on('disconnect', () => {
    });
  });
  function notifyAvatarChanged(userId, newUrl) {
    io.to(`user:${userId}`).emit('avatar:changed', { userId, avatar_url: newUrl });
  }


  function disconnectUser(userId) {
    io.to(`user:${userId}`).emit('force_disconnect', { reason: 'user_deleted' });
    io.in(`user:${userId}`).disconnectSockets(true);
  }

  return { io, notifyAvatarChanged, disconnectUser };
}
