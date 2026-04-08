import { describe, it, expect, beforeEach } from 'vitest';
import { ChessGame } from './Game.js';

describe('ChessGame - Castling Edge Cases', () => {
  let game: ChessGame;

  beforeEach(() => {
    game = new ChessGame('white', true);
  });

  it('should not allow castling when king is in check', () => {
    // Place a rook to put the king in check
    game.state.board[6][1] = 'r'; // Black rook
    game.state.board[7][4] = 'K'; // White king
    game.state.board[7][7] = 'R'; // White rook

    // King should be in check from black rook
    const kingInCheck = game.isInCheck('white');
    expect(kingInCheck).toBe(true);

    // Should not have castling moves
    const moves = game.getMoves(7, 4, 'white');
    const castlingMoves = moves.filter(m => m.y === 6 || m.y === 2);
    expect(castlingMoves.length).toBe(0);
  });

  it('should not allow castling through check', () => {
    game.state.board[7][7] = 'R'; // White rook at h1
    game.state.board[7][4] = 'K'; // White king at e1
    game.state.board[6][5] = 'b'; // Black bishop at f6 (attacks f6, g6)

    // Squares to pass through in king-side castling: f6, g6
    // Black bishop at f6 attacks both, so king cannot pass through
    const moves = game.getMoves(7, 4, 'white');
    const castlingMoves = moves.filter(m => m.y === 6 || m.y === 2);
    expect(castlingMoves.length).toBe(0);
  });

  it('should not allow castling into check', () => {
    game.state.board[7][7] = 'R'; // White rook at h1
    game.state.board[7][4] = 'K'; // White king at e1
    game.state.board[0][5] = 'b'; // Black bishop at f8 (attacks g1)

    // Destination square g1 would be under attack from bishop at f8
    const moves = game.getMoves(7, 4, 'white');
    const kingSideCastling = moves.find(m => m.y === 6);
    expect(kingSideCastling).toBeUndefined();
  });

  it('should allow normal castling when all conditions met', () => {
    game.state.board[7][7] = 'R'; // White rook at h1
    game.state.board[7][4] = 'K'; // White king at e1
    game.state.board[7][5] = '';
    game.state.board[7][6] = '';

    const moves = game.getMoves(7, 4, 'white');
    const kingSideCastling = moves.find(m => m.y === 6);
    expect(kingSideCastling).toBeDefined();
    expect(kingSideCastling?.x).toBe(7);
    expect(kingSideCastling?.y).toBe(6);
  });

  it('should not allow castling after king has moved', () => {
    game.state.board[7][7] = 'R';
    game.state.board[7][4] = 'K';
    game.state.board[7][5] = '';
    game.state.board[7][6] = '';
    game.state.kingMoved.white = true;

    const moves = game.getMoves(7, 4, 'white');
    const castlingMoves = moves.filter(m => m.y === 6 || m.y === 2);
    expect(castlingMoves.length).toBe(0);
  });

  it('should not allow castling after rook has moved', () => {
    game.state.board[7][7] = 'R';
    game.state.board[7][4] = 'K';
    game.state.board[7][5] = '';
    game.state.board[7][6] = '';
    game.state.rookMoved.white.right = true;

    const moves = game.getMoves(7, 4, 'white');
    const castlingMoves = moves.filter(m => m.y === 6 || m.y === 2);
    expect(castlingMoves.length).toBe(0);
  });
});

describe('ChessGame - Insufficient Material', () => {
  it('should detect King vs King as draw', () => {
    const game = new ChessGame('white', true);
    // Clear all pieces except kings
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (game.state.board[r][c] !== 'k' && game.state.board[r][c] !== 'K') {
          game.state.board[r][c] = '';
        }
      }
    }

    expect(game.isInsufficientMaterial()).toBe(true);
  });

  it('should detect King + Bishop as draw', () => {
    const game = new ChessGame('white', true);
    // Clear all pieces except kings and one bishop
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (game.state.board[r][c] !== 'k' && game.state.board[r][c] !== 'K' && game.state.board[r][c] !== 'b') {
          game.state.board[r][c] = '';
        }
      }
    }

    expect(game.isInsufficientMaterial()).toBe(true);
  });

  it('should detect King + Knight as draw', () => {
    const game = new ChessGame('white', true);
    // Clear all pieces except kings and one knight
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (game.state.board[r][c] !== 'k' && game.state.board[r][c] !== 'K' && game.state.board[r][c] !== 'n') {
          game.state.board[r][c] = '';
        }
      }
    }

    expect(game.isInsufficientMaterial()).toBe(true);
  });

  it('should detect same-color bishops as draw', () => {
    const game = new ChessGame('white', true);
    // Clear all pieces except kings and two bishops on same color
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (game.state.board[r][c] !== 'k' && game.state.board[r][c] !== 'K' && game.state.board[r][c] !== 'b') {
          game.state.board[r][c] = '';
        }
      }
    }

    // Place two white bishops on same color squares
    // Light square: (row + col) % 2 === 0
    game.state.board[7][1] = 'B'; // b1 (light: 7+1=8, even)
    game.state.board[7][5] = 'B'; // f1 (light: 7+5=12, even)

    expect(game.isInsufficientMaterial()).toBe(true);
  });

  it('should not detect opposite-color bishops as draw', () => {
    const game = new ChessGame('white', true);
    // Clear all pieces except kings and two bishops on opposite colors
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (game.state.board[r][c] !== 'k' && game.state.board[r][c] !== 'K' && game.state.board[r][c] !== 'b') {
          game.state.board[r][c] = '';
        }
      }
    }

    // Place two white bishops on opposite color squares
    game.state.board[7][1] = 'B'; // b1 (light)
    game.state.board[7][4] = 'B'; // e1 (dark: 7+4=11, odd)

    expect(game.isInsufficientMaterial()).toBe(false);
  });
});

describe('ChessGame - Promotion', () => {
  let game: ChessGame;

  beforeEach(() => {
    game = new ChessGame('white', true);
  });

  it('should promote pawn to Queen by default', () => {
    // Place white pawn on 7th rank, one move from promotion
    game.state.board[1][0] = 'P';
    game.state.turn = 'white';

    const result = game.makeMove({ x: 1, y: 0 }, { x: 0, y: 0 }, 'white');

    expect(result.promotion).toBe(true);
    expect(result.promotionPiece).toBe('Q');
    expect(game.state.board[0][0]).toBe('Q');
  });

  it('should promote pawn to Rook when specified', () => {
    game.state.board[1][0] = 'P';
    game.state.turn = 'white';

    const result = game.makeMove({ x: 1, y: 0 }, { x: 0, y: 0 }, 'white', 'R');

    expect(result.promotion).toBe(true);
    expect(result.promotionPiece).toBe('R');
    expect(game.state.board[0][0]).toBe('R');
  });

  it('should promote pawn to Bishop when specified', () => {
    game.state.board[1][0] = 'P';
    game.state.turn = 'white';

    const result = game.makeMove({ x: 1, y: 0 }, { x: 0, y: 0 }, 'white', 'B');

    expect(result.promotion).toBe(true);
    expect(result.promotionPiece).toBe('B');
    expect(game.state.board[0][0]).toBe('B');
  });

  it('should promote pawn to Knight when specified', () => {
    game.state.board[1][0] = 'P';
    game.state.turn = 'white';

    const result = game.makeMove({ x: 1, y: 0 }, { x: 0, y: 0 }, 'white', 'N');

    expect(result.promotion).toBe(true);
    expect(result.promotionPiece).toBe('N');
    expect(game.state.board[0][0]).toBe('N');
  });

  it('should handle black pawn promotion', () => {
    game.state.board[6][0] = 'p';
    game.state.turn = 'black';

    const result = game.makeMove({ x: 6, y: 0 }, { x: 7, y: 0 }, 'black', 'q');

    expect(result.promotion).toBe(true);
    expect(result.promotionPiece).toBe('q');
    expect(game.state.board[7][0]).toBe('q');
  });
});
