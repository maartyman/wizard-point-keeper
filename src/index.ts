import { GameState, Player, Round, GameHistoryItem } from './types';
import { calculateScore } from './utils/scoring';

// State
let gameState: GameState = {
  players: [],
  rounds: [],
  currentRound: 1,
  maxRounds: 0,
  dealerIndex: 0,
  strictMode: false,
  currentBids: {},
  phase: 'SETUP',
};

let currentBids: Record<string, number> = {};
let editState: {
  roundIndex: number;
  mode: 'BIDS' | 'TRICKS';
  savedCurrentBids: Record<string, number>;
  savedInputs: Record<string, number>;
} | null = null;

// DOM Elements
const setupView = document.getElementById('setup-view')!;
const gameView = document.getElementById('game-view')!;
const appEl = document.getElementById('app')!;
const playerNameInput = document.getElementById('player-name-input') as HTMLInputElement;
const addPlayerBtn = document.getElementById('add-player-btn')!;
const playerListEl = document.getElementById('player-list')!;
const startGameBtn = document.getElementById('start-game-btn')!;
const historyListEl = document.getElementById('history-list')!;
const strictModeToggle = document.getElementById('strict-mode-toggle') as HTMLInputElement;

const roundTitle = document.getElementById('round-title')!;
const dealerDisplay = document.getElementById('dealer-display')!;
const inputsGrid = document.getElementById('inputs-grid')!;
const roundTotalDisplay = document.getElementById('round-total-display')!;
const strictModeWarning = document.getElementById('strict-mode-warning')!;
const tricksTotalWarning = document.getElementById('tricks-total-warning')!;
const submitRoundBtn = document.getElementById('submit-round-btn') as HTMLButtonElement;
const backToBidsBtn = document.getElementById('back-to-bids-btn') as HTMLButtonElement;
const cancelEditBtn = document.getElementById('cancel-edit-btn') as HTMLButtonElement;
const resetGameBtn = document.getElementById('reset-game-btn')!;
const endGameBtn = document.getElementById('end-game-btn')!;

const scoreboardHeaderRow = document.getElementById('scoreboard-header-row')!;
const scoreboardBody = document.getElementById('scoreboard-body')!;

// Setup Logic
let tempPlayers: string[] = [];

// Persistence Logic
const STORAGE_KEY = 'wizard_game_state';
const HISTORY_KEY = 'wizard_game_history';

function saveGame() {
  if (editState) {
    gameState.currentBids = { ...editState.savedCurrentBids };
  } else {
    gameState.currentBids = { ...currentBids };
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(gameState));
}

function loadGame() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      // Basic validation
      if (parsed.players && parsed.rounds && parsed.phase) {
        gameState = parsed;

        // Ensure dealerIndex exists for older saves
        if (typeof gameState.dealerIndex === 'undefined') {
          gameState.dealerIndex = 0;
        }

        if (!gameState.currentBids) {
          gameState.currentBids = {};
        }
        currentBids = { ...gameState.currentBids };

        if (gameState.phase !== 'SETUP') {
          setupView.classList.add('hidden');
          gameView.classList.remove('hidden');
          appEl.classList.remove('setup-screen');
          appEl.classList.add('game-screen');
          resetGameBtn.style.display = 'block';

          if (gameState.phase !== 'GAME_OVER') {
            endGameBtn.style.display = 'block';
          }

          initScoreboard();
          renderRoundInput();

          if (gameState.phase === 'GAME_OVER') {
             inputsGrid.innerHTML = '';
             roundTitle.textContent = 'Game Over';
             dealerDisplay.style.display = 'none';
             submitRoundBtn.style.display = 'none';
             backToBidsBtn.style.display = 'none';
             cancelEditBtn.style.display = 'none';
             endGameBtn.style.display = 'none';
          }
        } else {
          appEl.classList.remove('game-screen');
          appEl.classList.add('setup-screen');
        }
      }
    } catch (e) {
      console.error('Failed to load game state', e);
    }
  }
}

function saveToHistory() {
  const history: GameHistoryItem[] = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');

  // Find winner
  const winner = gameState.players.reduce((prev, current) => (prev.score > current.score) ? prev : current);

  const item: GameHistoryItem = {
    id: crypto.randomUUID(),
    date: new Date().toLocaleDateString(),
    players: gameState.players.map(p => p.name),
    winner: winner.name
  };

  history.unshift(item); // Add to top
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  renderHistory();
}

function renderHistory() {
  const history: GameHistoryItem[] = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
  historyListEl.innerHTML = '';

  if (history.length === 0) {
    historyListEl.innerHTML = '<p style="color: var(--text-secondary); text-align: center;">No previous games found.</p>';
    return;
  }

  history.forEach(item => {
    const div = document.createElement('div');
    div.className = 'history-item';

    const infoDiv = document.createElement('div');
    infoDiv.innerHTML = `
      <div class="history-winner">Winner: ${item.winner}</div>
      <div class="history-date">${item.date} - ${item.players.length} Players</div>
      <div style="font-size: 0.8em; color: #888;">${item.players.join(', ')}</div>
    `;

    const replayBtn = document.createElement('button');
    // Use primary style for better visibility
    replayBtn.textContent = 'Use Players';
    replayBtn.style.fontSize = '0.9em';
    replayBtn.style.padding = '8px 16px';
    replayBtn.style.whiteSpace = 'nowrap';
    replayBtn.onclick = () => {
      tempPlayers = [...item.players];
      renderPlayerList();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    div.appendChild(infoDiv);
    div.appendChild(replayBtn);
    historyListEl.appendChild(div);
  });
}

resetGameBtn.addEventListener('click', () => {
  if (confirm('Are you sure you want to reset the game? All progress will be lost.')) {
    localStorage.removeItem(STORAGE_KEY);
    location.reload();
  }
});

endGameBtn.addEventListener('click', () => {
  if (confirm('Are you sure you want to end the game early? It will be saved to history.')) {
    gameState.phase = 'GAME_OVER';
    saveGame();
    saveToHistory();
    if (editState) {
      currentBids = editState.savedCurrentBids;
      editState = null;
    }

    inputsGrid.innerHTML = '';
    roundTitle.textContent = 'Game Over (Ended Early)';
    dealerDisplay.style.display = 'none';
    submitRoundBtn.style.display = 'none';
    backToBidsBtn.style.display = 'none';
    cancelEditBtn.style.display = 'none';
    endGameBtn.style.display = 'none';
  }
});

backToBidsBtn.addEventListener('click', () => {
  const activePhase = getActivePhase();
  if (activePhase !== 'TRICKS') {
    return;
  }

  if (editState) {
    editState.mode = 'BIDS';
    renderRoundInput(currentBids);
  } else {
    gameState.phase = 'BIDDING';
    saveGame();
    renderRoundInput(currentBids);
  }
});

cancelEditBtn.addEventListener('click', () => {
  if (!editState) {
    return;
  }
  cancelEdit();
});

// Initialize
renderHistory();
appEl.classList.add('setup-screen');
loadGame();

function renderPlayerList() {
  playerListEl.innerHTML = '';
  tempPlayers.forEach((name, index) => {
    const li = document.createElement('li');

    const nameSpan = document.createElement('span');
    nameSpan.textContent = name;

    const controls = document.createElement('div');
    controls.className = 'player-controls';

    // Up Button
    if (index > 0) {
      const upBtn = document.createElement('button');
      upBtn.className = 'icon-btn';
      upBtn.innerHTML = '↑';
      upBtn.title = 'Move Up';
      upBtn.onclick = () => {
        [tempPlayers[index], tempPlayers[index - 1]] = [tempPlayers[index - 1], tempPlayers[index]];
        renderPlayerList();
      };
      controls.appendChild(upBtn);
    }

    // Down Button
    if (index < tempPlayers.length - 1) {
      const downBtn = document.createElement('button');
      downBtn.className = 'icon-btn';
      downBtn.innerHTML = '↓';
      downBtn.title = 'Move Down';
      downBtn.onclick = () => {
        [tempPlayers[index], tempPlayers[index + 1]] = [tempPlayers[index + 1], tempPlayers[index]];
        renderPlayerList();
      };
      controls.appendChild(downBtn);
    }

    // Remove Button
    const removeBtn = document.createElement('button');
    removeBtn.className = 'icon-btn';
    removeBtn.innerHTML = '×';
    removeBtn.style.color = 'var(--error-color)';
    removeBtn.title = 'Remove';
    removeBtn.onclick = () => {
      tempPlayers.splice(index, 1);
      renderPlayerList();
    };
    controls.appendChild(removeBtn);

    li.appendChild(nameSpan);
    li.appendChild(controls);
    playerListEl.appendChild(li);
  });

  if (tempPlayers.length > 0) {
    startGameBtn.style.display = (tempPlayers.length >= 3 && tempPlayers.length <= 6) ? 'block' : 'none';
  } else {
    startGameBtn.style.display = 'none';
  }

  addPlayerBtn.toggleAttribute('disabled', tempPlayers.length >= 6);
}

addPlayerBtn.addEventListener('click', () => {
  const name = playerNameInput.value.trim();
  if (name) {
    if (tempPlayers.length >= 6) {
      alert('You can only have between 3 and 6 players.');
      return;
    }
    tempPlayers.push(name);
    playerNameInput.value = '';
    renderPlayerList();
  }
});

playerNameInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    addPlayerBtn.click();
  }
});

startGameBtn.addEventListener('click', () => {
  if (tempPlayers.length < 3 || tempPlayers.length > 6) {
    alert('Please add between 3 and 6 players.');
    return;
  }

  const newPlayers: Player[] = tempPlayers.map(name => ({
    id: crypto.randomUUID(),
    name,
    score: 0
  }));

  // Determine max rounds based on player count
  let maxRounds = 0;
  switch (newPlayers.length) {
    case 3: maxRounds = 20; break;
    case 4: maxRounds = 15; break;
    case 5: maxRounds = 12; break;
    case 6: maxRounds = 10; break;
  }

  gameState.players = newPlayers;
  gameState.maxRounds = maxRounds;
  gameState.dealerIndex = 0; // First player deals first
  gameState.strictMode = strictModeToggle.checked;
  gameState.currentBids = {};
  gameState.phase = 'BIDDING';
  currentBids = {};

  saveGame();

  setupView.classList.add('hidden');
  gameView.classList.remove('hidden');
  appEl.classList.remove('setup-screen');
  appEl.classList.add('game-screen');
  resetGameBtn.style.display = 'block';
  endGameBtn.style.display = 'block';

  initScoreboard();
  renderRoundInput();
});

// Game Logic

function getActivePhase(): GameState['phase'] {
  if (editState) {
    return editState.mode === 'BIDS' ? 'BIDDING' : 'TRICKS';
  }
  return gameState.phase;
}

function getActiveRoundNumber(): number {
  if (editState) {
    return gameState.rounds[editState.roundIndex].roundNumber;
  }
  return gameState.currentRound;
}

function getDealerIndexForRound(roundNumber: number): number {
  return (roundNumber - 1) % gameState.players.length;
}

function getDefaultPrefillValues(): Record<string, number> {
  if (editState) {
    const round = gameState.rounds[editState.roundIndex];
    return editState.mode === 'BIDS' ? round.bids : round.tricks;
  }

  if (gameState.phase === 'BIDDING' && Object.keys(currentBids).length > 0) {
    return currentBids;
  }

  return {};
}

function readInputValues() {
  const inputs = inputsGrid.querySelectorAll('input');
  const values: Record<string, number> = {};
  let allValid = true;
  const activePhase = getActivePhase();
  const roundNumber = getActiveRoundNumber();

  inputs.forEach(input => {
    const val = parseInt(input.value);
    const exceedsRound = activePhase === 'TRICKS' && val > roundNumber;
    if (isNaN(val) || val < 0 || exceedsRound) {
      allValid = false;
    } else {
      values[input.dataset.playerId!] = val;
    }
  });

  return { values, allValid };
}

function collectDraftInputs(): Record<string, number> {
  const inputs = inputsGrid.querySelectorAll('input');
  const values: Record<string, number> = {};

  inputs.forEach(input => {
    const val = parseInt(input.value);
    if (!isNaN(val) && val >= 0) {
      values[input.dataset.playerId!] = val;
    }
  });

  return values;
}

function recalculatePlayerTotals() {
  gameState.players.forEach(player => {
    player.score = 0;
  });

  gameState.rounds.forEach(round => {
    gameState.players.forEach(player => {
      player.score += round.scores[player.id] || 0;
    });
  });
}

function startEditRound(roundIndex: number) {
  if (editState || gameState.phase === 'GAME_OVER' || gameState.phase === 'SETUP') {
    return;
  }

  editState = {
    roundIndex,
    mode: 'BIDS',
    savedCurrentBids: { ...currentBids },
    savedInputs: collectDraftInputs()
  };

  currentBids = { ...gameState.rounds[roundIndex].bids };
  renderRoundInput();
  renderScoreboardBody();
}

function cancelEdit() {
  if (!editState) {
    return;
  }

  currentBids = editState.savedCurrentBids;
  const restoreInputs = editState.savedInputs;
  editState = null;

  renderRoundInput(restoreInputs);
  renderScoreboardBody();
}

function finishEditRound(trickValues: Record<string, number>) {
  if (!editState) {
    return;
  }

  const round = gameState.rounds[editState.roundIndex];
  const roundScores: Record<string, number> = {};

  gameState.players.forEach(player => {
    const bid = currentBids[player.id];
    const trickCount = trickValues[player.id];
    const score = calculateScore(bid, trickCount);
    roundScores[player.id] = score;
  });

  round.bids = { ...currentBids };
  round.tricks = trickValues;
  round.scores = roundScores;

  recalculatePlayerTotals();
  saveGame();

  const restoreInputs = editState.savedInputs;
  currentBids = editState.savedCurrentBids;
  editState = null;

  renderRoundInput(restoreInputs);
  renderScoreboardBody();
}

function initScoreboard() {
  scoreboardHeaderRow.innerHTML = '';

  const roundHeader = document.createElement('th');
  roundHeader.textContent = 'Round';
  scoreboardHeaderRow.appendChild(roundHeader);

  gameState.players.forEach(p => {
    const th = document.createElement('th');
    th.textContent = p.name;
    scoreboardHeaderRow.appendChild(th);
  });

  const editHeader = document.createElement('th');
  editHeader.textContent = 'Edit';
  scoreboardHeaderRow.appendChild(editHeader);

  renderScoreboardBody();
}

function renderRoundInput(prefillOverride?: Record<string, number>) {
  inputsGrid.innerHTML = '';
  roundTotalDisplay.textContent = '0';
  strictModeWarning.style.display = 'none';
  tricksTotalWarning.style.display = 'none';
  submitRoundBtn.disabled = false;

  const activePhase = getActivePhase();
  const roundNumber = getActiveRoundNumber();
  const dealerIndex = getDealerIndexForRound(roundNumber);
  const dealerName = gameState.players[dealerIndex].name;
  dealerDisplay.textContent = `Dealer: ${dealerName}`;
  dealerDisplay.style.display = 'inline-block';

  if (activePhase === 'BIDDING') {
    roundTitle.textContent = editState
      ? `Edit Round ${roundNumber}: Enter Bids`
      : `Round ${roundNumber}: Enter Bids`;
    submitRoundBtn.textContent = editState ? 'Save Bids' : 'Submit Bids';
  } else {
    roundTitle.textContent = editState
      ? `Edit Round ${roundNumber}: Enter Tricks Taken`
      : `Round ${roundNumber}: Enter Tricks Taken`;
    submitRoundBtn.textContent = editState ? 'Save Tricks' : 'Submit Tricks';
  }

  backToBidsBtn.style.display = activePhase === 'TRICKS' ? 'inline-block' : 'none';
  cancelEditBtn.style.display = editState ? 'inline-block' : 'none';

  // Reorder inputs: Start from player AFTER dealer, wrap around, end with dealer
  const playerCount = gameState.players.length;
  const startIndex = (dealerIndex + 1) % playerCount;
  const prefillValues = prefillOverride ?? getDefaultPrefillValues();

  for (let i = 0; i < playerCount; i++) {
    const playerIndex = (startIndex + i) % playerCount;
    const player = gameState.players[playerIndex];

    const div = document.createElement('div');
    div.className = 'player-input';

    const label = document.createElement('label');
    label.textContent = player.name;

    if (activePhase === 'TRICKS' && currentBids[player.id] !== undefined) {
      const bidSpan = document.createElement('span');
      bidSpan.style.fontSize = '0.8em';
      bidSpan.style.color = '#888';
      bidSpan.style.marginLeft = '0.5rem';
      bidSpan.textContent = `(Bid: ${currentBids[player.id]})`;
      label.appendChild(bidSpan);
    }

    const input = document.createElement('input');
    input.type = 'number';
    input.min = '0';
    input.max = roundNumber.toString();
    const prefill = prefillValues[player.id];
    input.value = typeof prefill === 'number' ? prefill.toString() : '0';
    input.dataset.playerId = player.id;

    // Auto-focus first input
    if (i === 0) {
        setTimeout(() => {
          input.focus();
          input.select();
        }, 50);
    }

    input.addEventListener('focus', () => input.select());
    input.addEventListener('input', updateTotalSum);

    div.appendChild(label);
    div.appendChild(input);
    inputsGrid.appendChild(div);
  }

  // Initial calculation
  updateTotalSum();
}

function updateTotalSum() {
  const inputs = inputsGrid.querySelectorAll('input');
  let total = 0;

  inputs.forEach(input => {
    const val = parseInt(input.value);
    if (!isNaN(val)) {
      total += val;
    }
  });

  roundTotalDisplay.textContent = total.toString();

  // Strict Mode Validation (Only applies during BIDDING)
  const activePhase = getActivePhase();
  const cardsDealt = getActiveRoundNumber();
  roundTotalDisplay.style.color = 'inherit';
  strictModeWarning.style.display = 'none';
  tricksTotalWarning.style.display = 'none';
  submitRoundBtn.disabled = false;

  if (activePhase === 'BIDDING' && gameState.strictMode) {
    if (total === cardsDealt) {
      roundTotalDisplay.style.color = 'var(--error-color)';
      strictModeWarning.style.display = 'inline';
      submitRoundBtn.disabled = true;
    }
    return;
  }

  if (activePhase === 'TRICKS') {
    if (total !== cardsDealt) {
      roundTotalDisplay.style.color = 'var(--error-color)';
      tricksTotalWarning.textContent = `Total must equal ${cardsDealt}`;
      tricksTotalWarning.style.display = 'inline';
      submitRoundBtn.disabled = true;
    }
  }
}

submitRoundBtn.addEventListener('click', () => {
  const { values, allValid } = readInputValues();
  if (!allValid) {
    alert('Please enter valid numbers for all players.');
    return;
  }

  const activePhase = getActivePhase();
  if (activePhase === 'SETUP' || activePhase === 'GAME_OVER') {
    return;
  }

  const roundNumber = getActiveRoundNumber();
  if (activePhase === 'TRICKS') {
    const totalTricks = Object.values(values).reduce((sum, val) => sum + val, 0);
    if (totalTricks !== roundNumber) {
      alert(`Total tricks must equal ${roundNumber}.`);
      return;
    }
  }

  if (activePhase === 'BIDDING') {
    currentBids = values;
    if (editState) {
      editState.mode = 'TRICKS';
      renderRoundInput();
    } else {
      gameState.phase = 'TRICKS';
      saveGame();
      renderRoundInput();
    }
  } else {
    if (editState) {
      finishEditRound(values);
      return;
    }

    // Calculate scores
    const roundScores: Record<string, number> = {};

    gameState.players.forEach(player => {
      const bid = currentBids[player.id];
      const trickCount = values[player.id];
      const score = calculateScore(bid, trickCount);

      roundScores[player.id] = score;
      player.score += score;
    });

    const newRound: Round = {
      roundNumber: gameState.currentRound,
      bids: currentBids,
      tricks: values,
      scores: roundScores
    };

    gameState.rounds.push(newRound);

    if (gameState.currentRound >= gameState.maxRounds) {
      gameState.phase = 'GAME_OVER';
      saveGame();
      saveToHistory();

      alert('Game Over! Check the scoreboard for the winner.');

      inputsGrid.innerHTML = '';
      roundTitle.textContent = 'Game Over';
      dealerDisplay.style.display = 'none';
      submitRoundBtn.style.display = 'none';
      backToBidsBtn.style.display = 'none';
      cancelEditBtn.style.display = 'none';
      endGameBtn.style.display = 'none';
    } else {
      gameState.currentRound++;
      // Rotate dealer
      gameState.dealerIndex = (gameState.dealerIndex + 1) % gameState.players.length;

      gameState.phase = 'BIDDING';
      currentBids = {};
      saveGame();
      renderRoundInput();
    }

    renderScoreboardBody();
  }
});

function renderScoreboardBody() {
  scoreboardBody.innerHTML = '';

  // Render rounds
  gameState.rounds.forEach((round, idx) => {
    const tr = document.createElement('tr');

    const tdRound = document.createElement('td');
    tdRound.textContent = round.roundNumber.toString();
    tr.appendChild(tdRound);

    gameState.players.forEach(p => {
      const td = document.createElement('td');

      const scoreCell = document.createElement('div');
      scoreCell.className = 'score-cell';

      const roundScoreSpan = document.createElement('span');
      roundScoreSpan.className = 'round-score';
      const scoreVal = round.scores[p.id];
      const sign = scoreVal > 0 ? '+' : '';
      roundScoreSpan.textContent = `${round.bids[p.id]}/${round.tricks[p.id]} (${sign}${scoreVal})`;

      const totalScoreSpan = document.createElement('span');
      totalScoreSpan.className = 'total-score';
      totalScoreSpan.textContent = getRunningTotal(p.id, idx).toString();

      scoreCell.appendChild(roundScoreSpan);
      scoreCell.appendChild(totalScoreSpan);
      td.appendChild(scoreCell);
      tr.appendChild(td);
    });

    const editTd = document.createElement('td');
    const editBtn = document.createElement('button');
    editBtn.className = 'edit-round-btn secondary';
    const isEditingRow = !!editState && editState.roundIndex === idx;
    editBtn.textContent = isEditingRow ? 'Editing' : 'Edit';
    editBtn.disabled = !!editState || gameState.phase === 'GAME_OVER';
    editBtn.onclick = () => startEditRound(idx);
    editTd.appendChild(editBtn);
    tr.appendChild(editTd);

    scoreboardBody.appendChild(tr);
  });

  // Render Total Row
  const totalRow = document.createElement('tr');
  totalRow.className = 'total-row';

  const tdTotalLabel = document.createElement('td');
  tdTotalLabel.textContent = 'Total';
  totalRow.appendChild(tdTotalLabel);

  gameState.players.forEach(p => {
    const td = document.createElement('td');
    td.textContent = p.score.toString();
    totalRow.appendChild(td);
  });

  const totalEditCell = document.createElement('td');
  totalRow.appendChild(totalEditCell);

  scoreboardBody.appendChild(totalRow);
}

function getRunningTotal(playerId: string, roundIndex: number): number {
  let total = 0;
  for (let i = 0; i <= roundIndex; i++) {
    total += gameState.rounds[i].scores[playerId] || 0;
  }
  return total;
}
