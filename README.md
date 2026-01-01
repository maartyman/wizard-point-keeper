# Wizard Point Keeper

A simple, offline-capable web application to track scores for the card game Wizard.

## Live Site

Play now: [https://maartyman.github.io/wizard-point-keeper/](https://maartyman.github.io/wizard-point-keeper/)

## Features

*   **Score Tracking**: Automatically calculates scores based on Wizard rules (20 + 10/trick for exact bids, -10/diff for wrong bids).
*   **Dealer Rotation**: Tracks who is dealing and rotates automatically.
*   **Input Ordering**: Input fields reorder so the player after the dealer is first.
*   **Strict Mode**: Optional rule enforcement where total bids cannot equal the number of cards dealt.
*   **Persistence**: Auto-saves your game so you can close the tab and resume later.
*   **History**: Keeps a log of previous games and winners.
*   **Replay**: Quickly start a new game with the same players from history.
*   **Dark Mode**: Easy on the eyes.

## Development

1.  Install dependencies: `npm install`
2.  Start dev server: `npm run dev`
3.  Build for production: `npm run build`

