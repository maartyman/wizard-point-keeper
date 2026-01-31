export interface Player {
  id: string;
  name: string;
  score: number;
}

export interface Round {
  roundNumber: number;
  bids: Record<string, number>; // playerId -> bid
  tricks: Record<string, number>; // playerId -> tricks taken
  scores: Record<string, number>; // playerId -> score for this round
}

export interface GameState {
  players: Player[];
  rounds: Round[];
  currentRound: number;
  maxRounds: number;
  dealerIndex: number;
  strictMode: boolean;
  currentBids?: Record<string, number>;
  phase: 'SETUP' | 'BIDDING' | 'TRICKS' | 'GAME_OVER';
}

export interface GameHistoryItem {
  id: string;
  date: string;
  players: string[];
  winner: string;
}
