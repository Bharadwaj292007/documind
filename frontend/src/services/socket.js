import { io } from 'socket.io-client';
import { BASE_URL, getAccessToken } from './api';

let socket = null;

export function getSocket() {
  if (!socket) {
    socket = io(BASE_URL, {
      autoConnect: false,
      auth: (cb) => cb({ token: getAccessToken() }),
    });
  }
  return socket;
}

export function connectSocket() {
  const s = getSocket();
  if (!s.connected) s.connect();
  return s;
}

export function disconnectSocket() {
  if (socket?.connected) socket.disconnect();
}
