import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

// Mock WebSocket for testing
class MockWebSocket {
  public readyState: number = WebSocket.CONNECTING;
  public messages: any[] = [];
  private onmessageHandler: ((event: MessageEvent) => void) | null = null;
  private onopenHandler: (() => void) | null = null;
  private oncloseHandler: (() => void) | null = null;

  constructor(url: string) {
    // Simulate connection
    setTimeout(() => {
      this.readyState = WebSocket.OPEN;
      this.onopenHandler?.();
    }, 10);
  }

  send(data: string) {
    this.messages.push(JSON.parse(data));
    // Simulate async message handling
    setTimeout(() => {
      if (this.onmessageHandler) {
        const event = { data: JSON.stringify(this.messages[this.messages.length - 1]) } as MessageEvent;
        this.onmessageHandler(event);
      }
    }, 5);
  }

  close() {
    this.readyState = WebSocket.CLOSED;
    setTimeout(() => {
      this.oncloseHandler?.();
    }, 5);
  }

  addEventListener(type: string, handler: any) {
    if (type === 'message') this.onmessageHandler = handler;
    if (type === 'open') this.onopenHandler = handler;
    if (type === 'close') this.oncloseHandler = handler;
  }

  removeEventListener(type: string, handler: any) {
    if (type === 'message' && this.onmessageHandler === handler) this.onmessageHandler = null;
    if (type === 'open' && this.onopenHandler === handler) this.onopenHandler = null;
    if (type === 'close' && this.oncloseHandler === handler) this.oncloseHandler = null;
  }
}

// Mock the global WebSocket
global.WebSocket = MockWebSocket as any;

// Re-index modules after mocking
import { index } from './index.js';

describe('Socket Server - Message Handling', () => {
  let mockWs: MockWebSocket;

  beforeEach(() => {
    mockWs = new MockWebSocket('ws://localhost:8080');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should create room on create_room message', () => {
    const data = { type: 'create_room', playerId: 'white' };

    mockWs.send(JSON.stringify(data));

    // Check if room was created (this would be verified by the actual game state)
    expect(mockWs.messages.length).toBeGreaterThan(0);
    const roomCreatedMsg = mockWs.messages.find(m => m.type === 'room_created');
    expect(roomCreatedMsg).toBeDefined();
    expect(roomCreatedMsg?.roomName).toMatch(/^.{8}$/); // Should have 8-char room code
  });

  it('should validate invalid playerId in create_room', () => {
    const data = { type: 'create_room', playerId: 'invalid' };

    mockWs.send(JSON.stringify(data));

    const errorMsg = mockWs.messages.find(m => m.type === 'error');
    expect(errorMsg).toBeDefined();
    expect(errorMsg?.message).toContain('Invalid playerId');
  });

  it('should join existing room on join_room message', () => {
    const data = { type: 'join_room', roomName: 'TEST123', playerId: 'black' };

    mockWs.send(JSON.stringify(data));

    const roomJoinedMsg = mockWs.messages.find(m => m.type === 'room_joined');
    expect(roomJoinedMsg).toBeDefined();
    expect(roomJoinedMsg?.roomName).toBe('TEST123');
  });

  it('should validate playerId in join_room', () => {
    const data = { type: 'join_room', roomName: 'TEST123', playerId: 'invalid' };

    mockWs.send(JSON.stringify(data));

    const errorMsg = mockWs.messages.find(m => m.type === 'error');
    expect(errorMsg).toBeDefined();
    expect(errorMsg?.message).toContain('Invalid playerId');
  });

  it('should validate move coordinates', () => {
    const data = {
      type: 'make_move',
      roomName: 'TEST123',
      playerId: 'white',
      from: { x: 9, y: 0 }, // Invalid x coordinate
      to: { x: 0, y: 0 }
    };

    mockWs.send(JSON.stringify(data));

    const errorMsg = mockWs.messages.find(m => m.type === 'error');
    expect(errorMsg).toBeDefined();
    expect(errorMsg?.message).toContain('Invalid move coordinates');
  });

  it('should validate turn in make_move', () => {
    const data = {
      type: 'make_move',
      roomName: 'TEST123',
      playerId: 'white', // Try to move when it's black's turn
      from: { x: 6, y: 4 },
      to: { x: 4, y: 4 }
    };

    // Set initial state to black's turn
    const state = {
      games: {
        'TEST123': {
          state: { turn: 'black', board: index.state.board }
        } as any
      }
    };
    Object.assign(index.state as any, state.games);

    mockWs.send(JSON.stringify(data));

    const errorMsg = mockWs.messages.find(m => m.type === 'error');
    expect(errorMsg).toBeDefined();
    expect(errorMsg?.message).toContain('Not your turn');
  });

  it('should validate promotion piece in make_move', () => {
    const data = {
      type: 'make_move',
      roomName: 'TEST123',
      playerId: 'white',
      from: { x: 6, y: 0 }, // White pawn at 6,0
      to: { x: 0, y: 0 }, // Moving to promotion row
      promotionPiece: 'X' // Invalid promotion piece
    };

    mockWs.send(JSON.stringify(data));

    const errorMsg = mockWs.messages.find(m => m.type === 'error');
    expect(errorMsg).toBeDefined();
    expect(errorMsg?.message).toContain('Invalid promotion piece');
  });

  it('should return legal moves on can_move request', () => {
    const data = {
      type: 'can_move',
      roomName: 'TEST123',
      playerId: 'white',
      index: { row: 6, col: 4 }
    };

    mockWs.send(JSON.stringify(data));

    const availableMovesMsg = mockWs.messages.find(m => m.type === 'available_moves');
    expect(availableMovesMsg).toBeDefined();
    expect(Array.isArray(availableMovesMsg?.moves)).toBe(true);
  });

  it('should handle suggest_move request', () => {
    const data = {
      type: 'suggest_move',
      roomName: 'TEST123',
      playerId: 'white'
    };

    mockWs.send(JSON.stringify(data));

    const suggestionsMsg = mockWs.messages.find(m => m.type === 'move_suggestions');
    expect(suggestionsMsg).toBeDefined();
    expect(suggestionsMsg?.suggestions).toBeDefined();
    expect(Array.isArray(suggestionsMsg?.suggestions)).toBe(true);
  });
});
