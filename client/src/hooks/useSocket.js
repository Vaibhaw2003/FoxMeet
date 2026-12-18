import { useCallback } from 'react';
import { useSocketContext } from '@/context/SocketContext';

export function useSocket() {
  const { socket, isConnected } = useSocketContext();

  const emit = useCallback(
    (event, payload, ack) => {
      if (!socket) return false;
      if (ack) {
        socket.emit(event, payload, ack);
      } else {
        socket.emit(event, payload);
      }
      return true;
    },
    [socket]
  );

  const on = useCallback(
    (event, handler) => {
      if (!socket) return () => {};
      socket.on(event, handler);
      return () => {
        socket.off(event, handler);
      };
    },
    [socket]
  );

  return {
    socket,
    isConnected,
    emit,
    on,
  };
}

export default useSocket;
