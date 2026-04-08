"use client";

import React, { useEffect, useRef, useState, useCallback } from 'react'

interface UseSocketOptions {
  url: string;
  roomId?: string;
  playerId?: string;
  onReconnect?: () => void;
}

function useSocket(options: UseSocketOptions) {
  const { url, roomId, playerId, onReconnect } = options;
  const socketRef = useRef<WebSocket | null>(null);
  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(false);
  const reconnectAttempts = useRef(0);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const connect = useCallback(() => {
    if (socketRef.current?.readyState === WebSocket.OPEN) {
      return; // Already connected
    }

    setLoading(true);
    setConnected(false);

    const ws = new WebSocket(url);
    socketRef.current = ws;

    ws.onopen = () => {
      console.log('WebSocket connected');
      setLoading(false);
      setConnected(true);
      reconnectAttempts.current = 0; // Reset reconnect counter on successful connection

      // Auto-rejoin room if available
      if (roomId && playerId) {
        const playerColor = playerId === 'white' ? 'white' : 'black';
        ws.send(JSON.stringify({
          type: 'join_room',
          roomName: roomId,
          playerId: playerColor
        }));
      }

      // Notify parent component of successful reconnect
      onReconnect?.();
    };

    ws.onmessage = (event) => {
      // Message handling is done in parent component
      // This hook just manages the connection lifecycle
    };

    ws.onclose = (event) => {
      console.log('WebSocket disconnected, code:', event.code, 'reason:', event.reason);
      setLoading(false);
      setConnected(false);
      socketRef.current = null;

      // Exponential backoff retry logic
      const maxAttempts = 10;
      if (reconnectAttempts.current < maxAttempts) {
        reconnectAttempts.current++;
        const baseDelay = 2000; // 2 seconds
        const maxDelay = 30000; // 30 seconds
        const delay = Math.min(baseDelay * Math.pow(2, reconnectAttempts.current - 1), maxDelay);

        console.log(`Attempting reconnect ${reconnectAttempts.current}/${maxAttempts} in ${delay}ms`);

        reconnectTimeoutRef.current = setTimeout(() => {
          connect();
        }, delay);
      } else {
        console.log('Max reconnect attempts reached. Manual reconnect required.');
      }
    };

    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
      // Close connection to trigger reconnect logic
      ws.close();
    };
  }, [url, roomId, playerId, onReconnect]);

  // Initial connection
  useEffect(() => {
    connect();

    return () => {
      // Cleanup on unmount
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      socketRef.current?.close();
    };
  }, [connect]);

  const manualReconnect = useCallback(() => {
    reconnectAttempts.current = 0; // Reset counter
    connect();
  }, [connect]);

  return {
    socket: socketRef,
    loading,
    connected,
    manualReconnect
  };
}

export default useSocket
