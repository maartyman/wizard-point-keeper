export const calculateScore = (bid: number, tricks: number): number => {
  if (bid === tricks) {
    return 20 + (10 * bid);
  } else {
    const diff = Math.abs(bid - tricks);
    return -10 * diff;
  }
};

