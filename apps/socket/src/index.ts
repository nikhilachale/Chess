import { WebSocket, WebSocketServer } from 'ws';
import { ChessGame } from "@repo/chess/Game";
import { ChessAI } from "@repo/chess/ChessAI";

const games: Record<string, ChessGame> = {};
const roomClients = new Map<string, Set<WebSocket>>();
const clientRoom = new Map<WebSocket, string>();

// Track room activity timestamps for cleanup
const roomLastActivity = new Map<string, number>();
const ROOM_CLEANUP_TIMEOUT = 5 * 60 * 1000; // 5 minutes in milliseconds

// Clean up inactive rooms periodically
setInterval(() => {
  const now = Date.now();
  for (const [roomName, lastActivity] of roomLastActivity.entries()) {
    if (now - lastActivity > ROOM_CLEANUP_TIMEOUT) {
      const clients = roomClients.get(roomName);
      if (clients && clients.size === 0) {
        // No clients in inactive room, clean it up
        console.log(`Cleaning up inactive room: ${roomName}`);
        delete games[roomName];
        roomClients.delete(roomName);
        roomLastActivity.delete(roomName);
      }
    }
  }
}, 60 * 1000); // Check every minute

const PORT = Number(process.env.PORT || 8080);
const DEFAULT_ALLOWED_ORIGINS = [
  "https://chesss.thecabbro.com",
  "https://chess-ui-cazh.onrender.com",
  "http://localhost:3000",
];

const allowedOrigins = (
  process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(",").map((origin) => origin.trim()).filter(Boolean)
    : DEFAULT_ALLOWED_ORIGINS
);

const isAllowedOrigin = (origin?: string) => {
  // Browsers send Origin; tools like Postman usually don't.
  if (!origin) return true;
  return allowedOrigins.includes(origin);
};

const joinRoom = (ws: WebSocket, roomName: string) => {
  const prevRoom = clientRoom.get(ws);
  if (prevRoom && roomClients.has(prevRoom)) {
    roomClients.get(prevRoom)?.delete(ws);
  }

  if (!roomClients.has(roomName)) {
    roomClients.set(roomName, new Set());
  }

  roomClients.get(roomName)?.add(ws);
  clientRoom.set(ws, roomName);
  // Update room activity timestamp
  roomLastActivity.set(roomName, Date.now());
};

const broadcastToRoom = (roomName: string, payload: unknown) => {
  const serialized = JSON.stringify(payload);
  const clients = roomClients.get(roomName);
  if (!clients) return;

  clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(serialized);
    }
  });
};

const wss = new WebSocketServer({
  port: PORT,
  verifyClient: (info, done) => {
    console.log("Incoming WebSocket Origin:", info.origin);
    if (isAllowedOrigin(info.origin)) done(true);
    else {
      console.warn("Rejected WS connection from origin:", info.origin);
      done(false, 403, "Forbidden");
    }
  },
});

console.log(`WebSocket server is running on port ${PORT}`);

wss.on("connection", ws => {
  console.log("A new client connected!");
  ws.on("error", console.error);

  ws.on("close", () => {
    const roomName = clientRoom.get(ws);
    if (!roomName) return;

    const clients = roomClients.get(roomName);
    clients?.delete(ws);
    if (clients && clients.size === 0) {
      roomClients.delete(roomName);
    }
    clientRoom.delete(ws);
  });

  ws.on("message", raw => {
    let data: any;

    try {
      const str = raw.toString().trim();
      if (!str) return; // ignore empty messages
      data = JSON.parse(str);
    } catch (err) {
      console.warn("Invalid WebSocket message received:", raw.toString());
      ws.send(JSON.stringify({ type: "error", message: "Invalid JSON payload" }));
      return;
    }

    switch (data.type) {
      case "create_room": {
        const playerId = data.playerId || "white";

        // Validate player identity
        const validPlayerIds = ["white", "black"];
        if (!playerId || !validPlayerIds.includes(playerId)) {
          return ws.send(JSON.stringify({
            type: "error",
            message: "Invalid playerId. Must be 'white' or 'black'."
          }));
        }

        const newGame = new ChessGame(playerId);
        games[newGame.state.roomId] = newGame;
        joinRoom(ws, newGame.state.roomId);
        ws.send(JSON.stringify({
          type: "room_created",
          roomName: newGame.state.roomId,
          game: newGame.state,
          turn: newGame.state.turn,
          id: playerId
        }));
        break;
      }

      case "join_room": {
        const { roomName, playerId } = data;
        const game = games[roomName];
        if (!game)
          return ws.send(JSON.stringify({ type: "error", message: "Room does not exist" }));
        if (!playerId)
          return ws.send(JSON.stringify({ type: "error", message: "Missing playerId" }));

        // Validate player identity
        const validPlayerIds = ["white", "black"];
        if (!validPlayerIds.includes(playerId)) {
          return ws.send(JSON.stringify({
            type: "error",
            message: "Invalid playerId. Must be 'white' or 'black'."
          }));
        }

        // Prevent spoofing: check if player ID is already taken
        if (game.state.players.includes(playerId)) {
          return ws.send(JSON.stringify({
            type: "error",
            message: "This player ID is already in use in this room."
          }));
        }

        if (!game.state.players.includes(playerId))
          game.state.players.push(playerId);

        joinRoom(ws, roomName);

        ws.send(JSON.stringify({
          type: "room_joined",
          game: game.state,
          id: playerId,
          roomName,
        }));
        break;
      }

      case "can_move": {
        const { roomName, playerId, index } = data;
        const game = games[roomName];
        const { row, col } = index || {};
        if (game && game.state.board?.[row]?.[col] !== undefined) {
          const moves = game.getMoves(row, col, playerId);
          ws.send(JSON.stringify({ type: "available_moves", moves }));
        }
        break;
      }

      case "make_move": {
        const { roomName, playerId, from, to, promotionPiece } = data;
        const game = games[roomName];
        if (!game)
          return ws.send(JSON.stringify({ type: "error", message: "Game not found" }));
        if (!playerId)
          return ws.send(JSON.stringify({ type: "error", message: "Missing playerId" }));
        if (!from || !to ||
            from.x < 0 || from.x > 7 || from.y < 0 || from.y > 7 ||
            to.x < 0 || to.x > 7 || to.y < 0 || to.y > 7)
          return ws.send(JSON.stringify({ type: "error", message: "Invalid move coordinates" }));

        // Validate promotion piece if provided
        if (promotionPiece) {
          const validPromotions = playerId === "white" ? ["Q", "R", "B", "N"] : ["q", "r", "b", "n"];
          if (!validPromotions.includes(promotionPiece)) {
            return ws.send(JSON.stringify({
              type: "error",
              message: "Invalid promotion piece. Must be one of: " + validPromotions.join(", ")
            }));
          }
        }

        // Authoritative move validation before executing
        if (game.state.turn !== playerId) {
          return ws.send(JSON.stringify({
            type: "error",
            message: "Not your turn",
            currentTurn: game.state.turn
          }));
        }

        const piece = game.state.board[from.x]?.[from.y];
        if (!piece) {
          return ws.send(JSON.stringify({ type: "error", message: "No piece at source position" }));
        }

        // Check if piece belongs to the player
        const isWhitePiece = piece === piece.toUpperCase();
        const isWhitePlayer = playerId === "white";
        if (isWhitePiece !== isWhitePlayer) {
          return ws.send(JSON.stringify({ type: "error", message: "Cannot move opponent's piece" }));
        }

        // Validate move is legal
        const legalMoves = game.getMoves(from.x, from.y, playerId);
        const isLegalMove = legalMoves.some(m => m.x === to.x && m.y === to.y);
        if (!isLegalMove) {
          return ws.send(JSON.stringify({
            type: "error",
            message: "Illegal move",
            availableMoves: legalMoves
          }));
        }

        try {
          const result = game.makeMove(from, to, playerId, promotionPiece);
          // Update room activity timestamp on move
          roomLastActivity.set(roomName, Date.now());
          broadcastToRoom(roomName, {
            type: "move_made",
            ...result,
            fromPlayer: playerId,
          });
        } catch (e: any) {
          ws.send(JSON.stringify({ type: "error", message: e.message || "Move failed" }));
        }
        break;
      }

      case "suggest_move": {
        const { roomName, playerId } = data;
        const game = games[roomName];
        if (!game)
          return ws.send(JSON.stringify({ type: "error", message: "Game not found" }));

        try {
          const ai = new ChessAI(game);
          const movesMade = game.state.moveCount;
          const suggestions = ai.getSuggestions(playerId as 'white' | 'black', 5, 2, movesMade);
          ws.send(JSON.stringify({
            type: "move_suggestions",
            suggestions,
            gamePhase: movesMade < 12 ? 'opening' : movesMade < 40 ? 'midgame' : 'endgame',
            moveCount: movesMade,
          }));
        } catch (e: any) {
          ws.send(JSON.stringify({
            type: "error",
            message: `AI suggestion failed: ${e.message}`,
          }));
        }
        break;
      }

      default:
        ws.send(JSON.stringify({ type: "error", message: "Unknown message type" }));
    }
  });
});