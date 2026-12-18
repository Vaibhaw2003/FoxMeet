import { io } from 'socket.io-client';
import ENV from '@/config/env';

class SocketService {
  constructor() {
    this.socket = null;
  }

  connect(token) {
    if (!token) return null;

    if (this.socket) {
      if (this.socket.auth?.token !== token) {
        this.disconnect();
      } else {
        if (!this.socket.connected) {
          this.socket.connect();
        }
        return this.socket;
      }
    }

    this.socket = io(ENV.SOCKET_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      withCredentials: true,
    });

    return this.socket;
  }

  disconnect() {
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }
  }

  getSocket() {
    return this.socket;
  }

  emit(event, payload, callback) {
    if (!this.socket) return false;
    if (callback) {
      this.socket.emit(event, payload, callback);
    } else {
      this.socket.emit(event, payload);
    }
    return true;
  }

  on(event, handler) {
    if (!this.socket) return () => {};
    this.socket.on(event, handler);
    return () => {
      this.socket?.off(event, handler);
    };
  }
}

export const socketService = new SocketService();
export default socketService;
