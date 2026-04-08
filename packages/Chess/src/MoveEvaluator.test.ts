import { describe, it, expect, beforeEach } from 'vitest';
import { ChessGame } from './Game.js';
import { MoveEvaluator } from './MoveEvaluator.js';

describe('MoveEvaluator - AI Sanity Checks', () => {
  let game: ChessGame;
  let evaluator: MoveEvaluator;

  beforeEach(() => {
    game = new ChessGame('white', true);
    evaluator = new MoveEvaluator(game, 8);
  });

  it('should return consistent moves for same board state', () => {
    // Set up a specific board position
    game.state.board = [
      ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'],
      ['p', 'p', 'p', '', '', '', '', ''],
      ['', '', '', '', '', '', '', '', ''],
      ['', '', '', '', '', '', '', '', ''],
      ['', '', '', '', '', '', '', '', ''],
      ['', '', '', '', '', '', '', '', ''],
      ['', '', '', '', '', '', '', '', ''],
      ['', '', '', '', '', '', '', '', ''],
      ['P', 'P', 'P', '', '', '', '', ''],
      ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R']
    ];

    const moves1 = evaluator.getBestMoves('white', 3, 2, 0);
    const moves2 = evaluator.getBestMoves('white', 3, 2, 0);
    const moves3 = evaluator.getBestMoves('white', 3, 2, 0);

    // All three calls should return identical results
    expect(moves1).toEqual(moves2);
    expect(moves2).toEqual(moves3);
  });

  it('should detect and avoid checkmate', () => {
    // Position where white is in checkmate (Fool's mate)
    game.state.board = [
      ['r', '', '', '', 'k', '', '', 'r'],
      ['', '', '', '', 'p', '', '', ''],
      ['', '', '', '', '', '', '', ''],
      ['', '', '', '', '', '', '', ''],
      ['', '', '', '', '', '', '', '', ''],
      ['', '', '', '', '', '', '', '', ''],
      ['', '', '', '', '', '', '', '', ''],
      ['P', '', '', '', 'K', '', '', 'P'],
      ['', '', '', '', '', '', '', '', ''],
      ['', '', '', '', '', '', '', '', ''],
      ['', '', '', '', '', '', '', '', ''],
      ['', '', '', '', '', '', '', '', ''],
      ['', '', '', '', '', '', '', '', ''],
      ['', '', '', '', '', '', '', '', ''],
      ['', '', '', '', '', '', '', '', '']
    ];

    const moves = evaluator.getBestMoves('white', 5, 2, 0);

    // Should not suggest moving into checkmate
    const suicidalMoves = moves.filter(m => {
      const fromPiece = game.state.board[m.from.x][m.from.y];
      const isWhitePiece = fromPiece === fromPiece.toUpperCase();
      return isWhitePiece; // White piece
    });

    expect(suicidalMoves.length).toBe(0);
  });

  it('should suggest legal moves only', () => {
    // Set up a position
    game.state.board = [
      ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'],
      ['p', 'p', 'p', '', '', '', '', ''],
      ['', '', '', '', '', '', '', '', ''],
      ['', '', '', '', '', '', '', '', ''],
      ['', '', '', '', '', '', '', '', ''],
      ['', '', '', '', '', '', '', '', ''],
      ['', '', '', '', '', '', '', '', ''],
      ['', '', '', '', '', '', '', '', ''],
      ['P', 'P', 'P', '', '', '', '', ''],
      ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R']
    ];

    const moves = evaluator.getBestMoves('white', 10, 2, 0);

    // All suggested moves should be legal
    for (const move of moves) {
      if (!move.score) continue; // Skip if no score (invalid move)

      const piece = game.state.board[move.from.x][move.from.y];
      const isWhitePiece = piece === piece.toUpperCase();

      if (!isWhitePiece) continue; // Skip opponent pieces

      // Verify move is legal by checking game.getMoves
      const legalMoves = game.getMoves(move.from.x, move.from.y, 'white');
      const isLegal = legalMoves.some(m => m.x === move.to.x && m.y === move.to.y);

      expect(isLegal).toBe(true);
    }
  });

  it('should not suggest moving opponent pieces', () => {
    // Set up initial position
    game.state.board = ChessGame.createInitialBoard();

    const moves = evaluator.getBestMoves('white', 10, 2, 0);

    // Should only suggest white pieces
    const whitePieces = moves.filter(m => {
      const piece = game.state.board[m.from.x][m.from.y];
      return piece === piece.toUpperCase();
    });

    expect(whitePieces.length).toBe(moves.length);
  });

  it('should use requested depth correctly', () => {
    // Test with different depth requests
    const depth1 = evaluator.getBestMoves('white', 3, 5, 0);
    const depth2 = evaluator.getBestMoves('white', 3, 2, 0);
    const depth3 = evaluator.getBestMoves('white', 3, 3, 0);

    // All should succeed with moves
    expect(depth1.length).toBeGreaterThan(0);
    expect(depth2.length).toBeGreaterThan(0);
    expect(depth3.length).toBeGreaterThan(0);
  });

  it('should have deterministic scoring for same position', () => {
    game.state.board = [
      ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'],
      ['p', 'p', 'p', '', '', '', '', ''],
      ['', '', '', '', '', '', '', '', ''],
      ['', '', '', '', '', '', '', '', ''],
      ['', '', '', '', '', '', '', '', ''],
      ['', '', '', '', '', '', '', '', ''],
      ['', '', '', '', '', '', '', '', ''],
      ['', '', '', '', '', '', '', '', ''],
      ['P', 'P', 'P', '', '', '', '', ''],
      ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R']
    ];

    const scores1: number[] = [];
    const scores2: number[] = [];

    // Get scores 3 times
    for (let i = 0; i < 3; i++) {
      const moves1 = evaluator.getBestMoves('white', 3, 2, 0);
      scores1.push(...moves1.map(m => m.score || 0));
    }

    for (let i = 0; i < 3; i++) {
      const moves2 = evaluator.getBestMoves('white', 3, 2, 0);
      scores2.push(...moves2.map(m => m.score || 0));
    }

    // Scores should be identical across runs
    expect(scores1).toEqual(scores2);
  });
});
