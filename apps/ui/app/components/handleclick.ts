// useHandleClick.ts

import { useChessStore } from "../store/chessStore";

interface PendingMove {
  from: { x: number; y: number };
  to: { x: number; y: number };
  isPromotion: boolean;
}

export const useHandleClick = () => {
  const {
    board,
    canMove,
    selectedPiece,
    playerId,
    currentTurn,
    socket,
    roomName,
    setSelectedPiece,
    setCanMove
  } = useChessStore();

  const handleSquareClick = (row: number, col: number) => {
    if (!playerId || currentTurn !== playerId) return null;

    // If a piece is already selected, try to move it
    if (selectedPiece) {
      if (canMove.some(move => move.x === row && move.y === col)) {
        // Check if this is a promotion move
        const piece = board[selectedPiece.x]?.[selectedPiece.y];
        const isWhitePiece = piece === piece.toUpperCase();
        const isWhitePlayer = playerId === "white";
        const promotionRow = isWhitePlayer ? 0 : 7;
        const isPromotion =
          isWhitePiece === isWhitePlayer &&
          piece.toLowerCase() === "p" &&
          row === promotionRow;

        return {
          from: selectedPiece,
          to: { x: row, y: col },
          isPromotion
        };
      }
      // If clicked on invalid square, deselect
      setSelectedPiece(null);
      setCanMove([]);
      return null;
    }

    // If clicking on a piece, select it and get possible moves
    if (board[row] && board[row][col] && socket) {
      socket.send(JSON.stringify({
        type: "can_move",
        roomName,
        playerId,
        index: { row, col }
      }));
      setSelectedPiece({ x: row, y: col });
    }
    return null;
  };

  return { handleSquareClick };
};

export type { PendingMove };