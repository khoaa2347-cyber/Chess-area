import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChessState, Color, Move } from './types';

export interface PublicRoomSummary {
  code: string;
  hostName: string;
  minutes: number;
  increment: number;
}

export interface RoomSnapshot {
  code: string;
  isPublic: boolean;
  minutes: number;
  increment: number;
  state: ChessState;
  whiteTimeMs: number;
  blackTimeMs: number;
  drawOfferFrom: Color | null;
  rematchCount: number;
  players: {
    w: { name: string; connected: boolean } | null;
    b: { name: string; connected: boolean } | null;
  };
}

export interface ChatBubble {
  sender: string;
  color: Color;
  text: string;
  timestamp: number;
}

export function useMultiplayer() {
  const wsRef = useRef<WebSocket | null>(null);
  const [connected, setConnected] = useState(false);
  const [room, setRoom] = useState<RoomSnapshot | null>(null);
  const [myColor, setMyColor] = useState<Color | 'spectator' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openRooms, setOpenRooms] = useState<PublicRoomSummary[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatBubble[]>([]);

  const connectSocket = useCallback((): Promise<WebSocket> => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      return Promise.resolve(wsRef.current);
    }

    return new Promise((resolve, reject) => {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        setConnected(true);
        setError(null);
        resolve(ws);
      };

      ws.onerror = () => {
        setConnected(false);
        setError('Không thể kết nối máy chủ trực tuyến.');
        reject(new Error('WebSocket error'));
      };

      ws.onclose = () => {
        setConnected(false);
        if (wsRef.current === ws) {
          wsRef.current = null;
        }
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data as string) as Record<string, unknown>;
          if (data.type === 'room:joined') {
            setMyColor((data.color as Color | 'spectator') ?? null);
            setRoom((data.room as RoomSnapshot) ?? null);
            setError(null);
            if (typeof data.code === 'string' && typeof data.token === 'string') {
              sessionStorage.setItem(`chess_room_${data.code}`, data.token);
            }
          } else if (data.type === 'room:state') {
            setRoom((data.room as RoomSnapshot) ?? null);
          } else if (data.type === 'room:error') {
            setError(String(data.message || 'Lỗi phòng chơi.'));
          } else if (data.type === 'room:chat') {
            setChatMessages((prev) => [
              ...prev.slice(-19),
              {
                sender: String(data.sender || ''),
                color: (data.color as Color) || 'w',
                text: String(data.text || ''),
                timestamp: Number(data.timestamp || Date.now()),
              },
            ]);
          }
        } catch {
          // ignore malformed messages
        }
      };
    });
  }, []);

  const refreshOpenRooms = useCallback(async () => {
    try {
      const res = await fetch('/api/rooms');
      if (!res.ok) return;
      const json = (await res.json()) as { rooms?: PublicRoomSummary[] };
      setOpenRooms(json.rooms ?? []);
    } catch {
      // offline or unreachable
    }
  }, []);

  const createRoom = useCallback(
    async (opts: {
      name: string;
      minutes: number;
      increment: number;
      color: Color | 'random';
      isPublic: boolean;
    }) => {
      setError(null);
      setChatMessages([]);
      const ws = await connectSocket();
      ws.send(JSON.stringify({ type: 'room:create', ...opts }));
    },
    [connectSocket]
  );

  const quickMatch = useCallback(
    async (opts: { name: string; minutes: number; increment: number }) => {
      setError(null);
      setChatMessages([]);
      const ws = await connectSocket();
      ws.send(JSON.stringify({ type: 'room:quickmatch', ...opts }));
    },
    [connectSocket]
  );

  const joinRoom = useCallback(
    async (code: string, name: string) => {
      setError(null);
      setChatMessages([]);
      const cleanCode = code.trim().toUpperCase();
      const token = sessionStorage.getItem(`chess_room_${cleanCode}`) || '';
      const ws = await connectSocket();
      ws.send(JSON.stringify({ type: 'room:join', code: cleanCode, name, token }));
    },
    [connectSocket]
  );

  const sendMove = useCallback((move: Move) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'room:move', move }));
    }
  }, []);

  const resignRoom = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'room:resign' }));
    }
  }, []);

  const offerDraw = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'room:draw_offer' }));
    }
  }, []);

  const respondDraw = useCallback((accept: boolean) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({ type: accept ? 'room:draw_accept' : 'room:draw_decline' })
      );
    }
  }, []);

  const requestRematch = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'room:rematch' }));
    }
  }, []);

  const sendChat = useCallback((text: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'room:chat', text }));
    }
  }, []);

  const leaveRoom = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setRoom(null);
    setMyColor(null);
    setConnected(false);
    setError(null);
    setChatMessages([]);
  }, []);

  useEffect(() => {
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, []);

  return {
    connected,
    room,
    myColor,
    error,
    openRooms,
    chatMessages,
    refreshOpenRooms,
    createRoom,
    quickMatch,
    joinRoom,
    sendMove,
    resignRoom,
    offerDraw,
    respondDraw,
    requestRematch,
    sendChat,
    leaveRoom,
    clearError: () => setError(null),
  };
}
