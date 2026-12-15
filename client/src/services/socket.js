import { io } from 'socket.io-client';
import { SOCKET_URL } from '../config';

export function createSocket() {
  return io(SOCKET_URL, {
    withCredentials: true, // the httpOnly auth cookie authenticates the connection
    autoConnect: false,
    transports: ['websocket', 'polling'],
    reconnectionDelay: 1000,
    reconnectionDelayMax: 8000,
  });
}

/** emit with acknowledgement → Promise (rejects on server error or timeout) */
export function emitAck(socket, event, payload, timeout = 15000) {
  return new Promise((resolve, reject) => {
    if (!socket) return reject(new Error('Not connected'));
    socket.timeout(timeout).emit(event, payload, (err, res) => {
      if (err) return reject(new Error('Connection problem, please try again'));
      if (!res?.ok) return reject(new Error(res?.error || 'Something went wrong'));
      resolve(res);
    });
  });
}
