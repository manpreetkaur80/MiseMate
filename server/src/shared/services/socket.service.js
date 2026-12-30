import { Server } from 'socket.io';
import { COOKIE_NAME, userFromToken } from '../../middleware/auth.middleware.js';

let io = null;

/** Staff-only sockets. Each user joins the room named after their role. */
export function initSocket(httpServer, origin) {
  io = new Server(httpServer, { cors: { origin, credentials: true } });
  io.use(async (socket, next) => {
    const match = socket.handshake.headers.cookie?.match(new RegExp(`(?:^|; )${COOKIE_NAME}=([^;]+)`));
    const user = await userFromToken(match?.[1]);
    if (!user) return next(new Error('unauthorized'));
    socket.join(user.role);
    next();
  });
  return io;
}

export function emit(event, payload, roles = ['ADMIN']) {
  io?.to(roles).emit(event, payload);
}
