import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import { createServer as createViteServer } from 'vite';
import { applyMove, createInitialState } from './src/chess/engine';
import type { ChessState, Color, Move } from './src/chess/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface RoomPlayer {
  token: string;
  name: string;
  color: Color;
  ws: WebSocket | null;
  connected: boolean;
}

interface Room {
  code: string;
  isPublic: boolean;
  minutes: number;
  increment: number;
  state: ChessState;
  whiteTimeMs: number;
  blackTimeMs: number;
  lastTurnTimestamp: number | null;
  players: {
    w?: RoomPlayer;
    b?: RoomPlayer;
  };
  spectators: Set<WebSocket>;
  drawOfferFrom: Color | null;
  rematchVotes: Set<Color>;
  createdAt: number;
}

const rooms = new Map<string, Room>();
const socketMeta = new WeakMap<WebSocket, { roomCode: string; token: string; role: Color | 'spectator' }>();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function generateToken(): string {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function computeLiveTimes(room: Room): { whiteTimeMs: number; blackTimeMs: number } {
  let w = room.whiteTimeMs;
  let b = room.blackTimeMs;
  if (
    room.minutes > 0 &&
    room.state.status === 'active' &&
    room.players.w &&
    room.players.b &&
    room.state.history.length > 0 &&
    room.lastTurnTimestamp !== null
  ) {
    const elapsed = Date.now() - room.lastTurnTimestamp;
    if (room.state.turn === 'w') w = Math.max(0, w - elapsed);
    else b = Math.max(0, b - elapsed);
  }
  return { whiteTimeMs: w, blackTimeMs: b };
}

function serializeRoom(room: Room) {
  const times = computeLiveTimes(room);
  return {
    code: room.code,
    isPublic: room.isPublic,
    minutes: room.minutes,
    increment: room.increment,
    state: room.state,
    whiteTimeMs: times.whiteTimeMs,
    blackTimeMs: times.blackTimeMs,
    drawOfferFrom: room.drawOfferFrom,
    rematchCount: room.rematchVotes.size,
    players: {
      w: room.players.w
        ? { name: room.players.w.name, connected: room.players.w.connected }
        : null,
      b: room.players.b
        ? { name: room.players.b.name, connected: room.players.b.connected }
        : null,
    },
  };
}

function sendJson(ws: WebSocket | null | undefined, payload: unknown) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(room: Room, extra?: Record<string, unknown>) {
  const payload = {
    type: 'room:state',
    room: serializeRoom(room),
    ...extra,
  };
  sendJson(room.players.w?.ws, payload);
  sendJson(room.players.b?.ws, payload);
  for (const spec of room.spectators) {
    sendJson(spec, payload);
  }
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  app.get('/api/rooms', (_req, res) => {
    const openRooms: { code: string; hostName: string; minutes: number; increment: number }[] = [];
    for (const room of rooms.values()) {
      if (room.isPublic && (!room.players.w || !room.players.b) && room.state.status === 'active') {
        const host = room.players.w ?? room.players.b;
        openRooms.push({
          code: room.code,
          hostName: host?.name || 'Kỳ thủ',
          minutes: room.minutes,
          increment: room.increment,
        });
      }
    }
    res.json({ rooms: openRooms.slice(0, 12) });
  });

  const portArgIndex = process.argv.indexOf('--port');
  const parsedPort =
    portArgIndex !== -1 ? Number(process.argv[portArgIndex + 1]) : Number.NaN;
  const listenPort =
    Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : 3000;

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (req, socket, head) => {
    const reqPath = (req.url || '').split('?')[0];
    if (reqPath !== '/ws') return;
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  });

  // Timeout checker every 1s
  const timeoutTimer = setInterval(() => {
    const now = Date.now();
    for (const [code, room] of rooms.entries()) {
      // Prune stale empty rooms older than 30 min
      const anyConnected =
        room.players.w?.connected || room.players.b?.connected || room.spectators.size > 0;
      if (!anyConnected && now - room.createdAt > 30 * 60 * 1000) {
        rooms.delete(code);
        continue;
      }

      if (
        room.minutes > 0 &&
        room.state.status === 'active' &&
        room.players.w &&
        room.players.b &&
        room.state.history.length > 0 &&
        room.lastTurnTimestamp !== null
      ) {
        const times = computeLiveTimes(room);
        if (times.whiteTimeMs <= 0) {
          room.whiteTimeMs = 0;
          room.state = { ...room.state, status: 'timeout', winner: 'b' };
          broadcastRoom(room);
        } else if (times.blackTimeMs <= 0) {
          room.blackTimeMs = 0;
          room.state = { ...room.state, status: 'timeout', winner: 'w' };
          broadcastRoom(room);
        }
      }
    }
  }, 1000);

  wss.on('connection', (ws) => {
    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString()) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = String(msg.type || '');

      if (type === 'room:create') {
        const name = String(msg.name || 'Kỳ thủ 1').slice(0, 24);
        const minutes = Math.max(0, Math.min(60, Number(msg.minutes ?? 10)));
        const increment = Math.max(0, Math.min(30, Number(msg.increment ?? 0)));
        const isPublic = msg.isPublic !== false;
        const pref = msg.color === 'w' || msg.color === 'b' ? msg.color : Math.random() < 0.5 ? 'w' : 'b';

        const code = generateRoomCode();
        const token = generateToken();
        const timeMs = minutes * 60 * 1000;

        const room: Room = {
          code,
          isPublic,
          minutes,
          increment,
          state: createInitialState(),
          whiteTimeMs: timeMs,
          blackTimeMs: timeMs,
          lastTurnTimestamp: null,
          players: {
            [pref]: { token, name, color: pref, ws, connected: true },
          },
          spectators: new Set(),
          drawOfferFrom: null,
          rematchVotes: new Set(),
          createdAt: Date.now(),
        };
        rooms.set(code, room);
        socketMeta.set(ws, { roomCode: code, token, role: pref });
        sendJson(ws, {
          type: 'room:joined',
          code,
          color: pref,
          token,
          room: serializeRoom(room),
        });
        return;
      }

      if (type === 'room:quickmatch') {
        const name = String(msg.name || 'Kỳ thủ').slice(0, 24);
        const minutes = Math.max(0, Math.min(60, Number(msg.minutes ?? 10)));
        const increment = Math.max(0, Math.min(30, Number(msg.increment ?? 0)));

        let openRoom: Room | undefined;
        for (const r of rooms.values()) {
          if (r.isPublic && r.state.status === 'active' && (!r.players.w || !r.players.b)) {
            openRoom = r;
            break;
          }
        }

        if (openRoom) {
          const assignColor: Color = !openRoom.players.w ? 'w' : 'b';
          const token = generateToken();
          openRoom.players[assignColor] = {
            token,
            name,
            color: assignColor,
            ws,
            connected: true,
          };
          socketMeta.set(ws, { roomCode: openRoom.code, token, role: assignColor });
          sendJson(ws, {
            type: 'room:joined',
            code: openRoom.code,
            color: assignColor,
            token,
            room: serializeRoom(openRoom),
          });
          broadcastRoom(openRoom);
          return;
        }

        // Create new public room if none waiting
        const code = generateRoomCode();
        const token = generateToken();
        const pref: Color = Math.random() < 0.5 ? 'w' : 'b';
        const timeMs = minutes * 60 * 1000;
        const room: Room = {
          code,
          isPublic: true,
          minutes,
          increment,
          state: createInitialState(),
          whiteTimeMs: timeMs,
          blackTimeMs: timeMs,
          lastTurnTimestamp: null,
          players: {
            [pref]: { token, name, color: pref, ws, connected: true },
          },
          spectators: new Set(),
          drawOfferFrom: null,
          rematchVotes: new Set(),
          createdAt: Date.now(),
        };
        rooms.set(code, room);
        socketMeta.set(ws, { roomCode: code, token, role: pref });
        sendJson(ws, {
          type: 'room:joined',
          code,
          color: pref,
          token,
          room: serializeRoom(room),
        });
        return;
      }

      if (type === 'room:join') {
        const code = String(msg.code || '').trim().toUpperCase();
        const name = String(msg.name || 'Kỳ thủ 2').slice(0, 24);
        const tokenArg = typeof msg.token === 'string' ? msg.token : '';
        const room = rooms.get(code);
        if (!room) {
          sendJson(ws, { type: 'room:error', message: `Không tìm thấy phòng ${code}.` });
          return;
        }

        // Reconnect existing player by token
        if (tokenArg && room.players.w?.token === tokenArg) {
          room.players.w.ws = ws;
          room.players.w.connected = true;
          socketMeta.set(ws, { roomCode: code, token: tokenArg, role: 'w' });
          sendJson(ws, { type: 'room:joined', code, color: 'w', token: tokenArg, room: serializeRoom(room) });
          broadcastRoom(room);
          return;
        }
        if (tokenArg && room.players.b?.token === tokenArg) {
          room.players.b.ws = ws;
          room.players.b.connected = true;
          socketMeta.set(ws, { roomCode: code, token: tokenArg, role: 'b' });
          sendJson(ws, { type: 'room:joined', code, color: 'b', token: tokenArg, room: serializeRoom(room) });
          broadcastRoom(room);
          return;
        }

        // Assign open seat
        const openColor: Color | null = !room.players.w ? 'w' : !room.players.b ? 'b' : null;
        if (openColor) {
          const token = generateToken();
          room.players[openColor] = { token, name, color: openColor, ws, connected: true };
          socketMeta.set(ws, { roomCode: code, token, role: openColor });
          sendJson(ws, { type: 'room:joined', code, color: openColor, token, room: serializeRoom(room) });
          broadcastRoom(room);
        } else {
          room.spectators.add(ws);
          socketMeta.set(ws, { roomCode: code, token: '', role: 'spectator' });
          sendJson(ws, { type: 'room:joined', code, color: 'spectator', token: '', room: serializeRoom(room) });
        }
        return;
      }

      const meta = socketMeta.get(ws);
      if (!meta) return;
      const room = rooms.get(meta.roomCode);
      if (!room) return;

      if (type === 'room:move') {
        if (meta.role !== 'w' && meta.role !== 'b') return;
        if (room.state.status !== 'active') return;
        if (room.state.turn !== meta.role) {
          sendJson(ws, { type: 'room:error', message: 'Chưa tới lượt của bạn.' });
          return;
        }
        if (!room.players.w || !room.players.b) {
          sendJson(ws, { type: 'room:error', message: 'Đang chờ đối thủ vào phòng.' });
          return;
        }

        const move = msg.move as Move | undefined;
        if (!move || typeof move.from !== 'number' || typeof move.to !== 'number') return;

        // Update clock before applying move
        const now = Date.now();
        if (room.minutes > 0 && room.state.history.length > 0 && room.lastTurnTimestamp !== null) {
          const elapsed = now - room.lastTurnTimestamp;
          if (meta.role === 'w') {
            room.whiteTimeMs = Math.max(0, room.whiteTimeMs - elapsed) + room.increment * 1000;
          } else {
            room.blackTimeMs = Math.max(0, room.blackTimeMs - elapsed) + room.increment * 1000;
          }
        } else if (room.minutes > 0 && room.state.history.length === 0) {
          // First move starts opponent's clock cleanly
        }

        try {
          room.state = applyMove(room.state, move);
          room.lastTurnTimestamp = now;
          room.drawOfferFrom = null;
          broadcastRoom(room);
        } catch {
          sendJson(ws, { type: 'room:error', message: 'Nước đi không hợp lệ.' });
        }
        return;
      }

      if (type === 'room:resign') {
        if (meta.role !== 'w' && meta.role !== 'b') return;
        if (room.state.status !== 'active') return;
        room.state = {
          ...room.state,
          status: 'resigned',
          winner: meta.role === 'w' ? 'b' : 'w',
        };
        broadcastRoom(room);
        return;
      }

      if (type === 'room:draw_offer') {
        if (meta.role !== 'w' && meta.role !== 'b') return;
        if (room.state.status !== 'active') return;
        room.drawOfferFrom = meta.role;
        broadcastRoom(room);
        return;
      }

      if (type === 'room:draw_accept') {
        if (meta.role !== 'w' && meta.role !== 'b') return;
        if (room.drawOfferFrom && room.drawOfferFrom !== meta.role && room.state.status === 'active') {
          room.state = { ...room.state, status: 'draw-agreement', winner: 'draw' };
          room.drawOfferFrom = null;
          broadcastRoom(room);
        }
        return;
      }

      if (type === 'room:draw_decline') {
        if (meta.role !== 'w' && meta.role !== 'b') return;
        room.drawOfferFrom = null;
        broadcastRoom(room);
        return;
      }

      if (type === 'room:rematch') {
        if (meta.role !== 'w' && meta.role !== 'b') return;
        room.rematchVotes.add(meta.role);
        if (room.rematchVotes.size >= 2) {
          // Swap colors
          const oldW = room.players.w;
          const oldB = room.players.b;
          room.players.w = oldB ? { ...oldB, color: 'w' } : undefined;
          room.players.b = oldW ? { ...oldW, color: 'b' } : undefined;
          if (room.players.w?.ws) {
            socketMeta.set(room.players.w.ws, {
              roomCode: room.code,
              token: room.players.w.token,
              role: 'w',
            });
            sendJson(room.players.w.ws, {
              type: 'room:joined',
              code: room.code,
              color: 'w',
              token: room.players.w.token,
              room: serializeRoom(room),
            });
          }
          if (room.players.b?.ws) {
            socketMeta.set(room.players.b.ws, {
              roomCode: room.code,
              token: room.players.b.token,
              role: 'b',
            });
            sendJson(room.players.b.ws, {
              type: 'room:joined',
              code: room.code,
              color: 'b',
              token: room.players.b.token,
              room: serializeRoom(room),
            });
          }
          room.state = createInitialState();
          room.whiteTimeMs = room.minutes * 60 * 1000;
          room.blackTimeMs = room.minutes * 60 * 1000;
          room.lastTurnTimestamp = null;
          room.drawOfferFrom = null;
          room.rematchVotes.clear();
          broadcastRoom(room);
        } else {
          broadcastRoom(room);
        }
        return;
      }

      if (type === 'room:chat') {
        if (meta.role !== 'w' && meta.role !== 'b') return;
        const text = String(msg.text || '').trim().slice(0, 140);
        if (!text) return;
        const senderName = room.players[meta.role]?.name || 'Kỳ thủ';
        const chatPayload = {
          type: 'room:chat',
          sender: senderName,
          color: meta.role,
          text,
          timestamp: Date.now(),
        };
        sendJson(room.players.w?.ws, chatPayload);
        sendJson(room.players.b?.ws, chatPayload);
        for (const spec of room.spectators) sendJson(spec, chatPayload);
      }
    });

    ws.on('close', () => {
      const meta = socketMeta.get(ws);
      if (!meta) return;
      const room = rooms.get(meta.roomCode);
      if (!room) return;
      if (meta.role === 'w' && room.players.w?.ws === ws) {
        room.players.w.connected = false;
        room.players.w.ws = null;
        broadcastRoom(room);
      } else if (meta.role === 'b' && room.players.b?.ws === ws) {
        room.players.b.connected = false;
        room.players.b.ws = null;
        broadcastRoom(room);
      } else {
        room.spectators.delete(ws);
      }
    });
  });

  let viteInstance: Awaited<ReturnType<typeof createViteServer>> | null = null;
  let viteReady = process.env.NODE_ENV === 'production';

  if (process.env.NODE_ENV !== 'production') {
    const vitePromise = createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    })
      .then((vite) => {
        viteInstance = vite;
        viteReady = true;
        return vite;
      })
      .catch((err) => {
        console.error('Failed to initialize Vite middleware:', err);
        process.exit(1);
      });

    const viteClientNoWsModule = `
const sheetsMap = new Map();
if ("document" in globalThis) {
  document.querySelectorAll("style[data-vite-dev-id]").forEach((el) => {
    sheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
}
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement("style");
    style.setAttribute("type", "text/css");
    style.setAttribute("data-vite-dev-id", id);
    style.textContent = content;
    document.head.appendChild(style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== "." && url[0] !== "/") return url;
  const pathname = url.replace(/[?#].*$/, "");
  const { search, hash } = new URL(url, "http://vite.dev");
  return \`\${pathname}?\${queryToInject}\${search ? "&" + search.slice(1) : ""}\${hash || ""}\`;
}
export class ErrorOverlay extends HTMLElement {}
`;

    app.use(async (req, res, next) => {
      if (req.path === '/@vite/client') {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.send(viteClientNoWsModule);
        return;
      }
      try {
        const vite = await vitePromise;
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(listenPort, '0.0.0.0', () => {
      server.removeListener('error', reject);
      console.log(
        `Chess server listening on http://0.0.0.0:${listenPort} (viteReady=${viteReady})`,
      );
      resolve();
    });
  });

  const shutdown = async () => {
    clearInterval(timeoutTimer);
    for (const client of wss.clients) {
      try {
        client.terminate();
      } catch {
        // ignore
      }
    }
    wss.close();
    if (viteInstance) {
      await viteInstance.close().catch(() => {});
    }
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 1500).unref();
  };

  process.once('SIGTERM', () => {
    void shutdown();
  });
  process.once('SIGINT', () => {
    void shutdown();
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
