// Generate a simulated cricket delivery
export function generateDelivery() {
  const random = Math.random() * 100;

  let runs = 0;
  let extras = 0;
  let extraType = null;
  let isLegal = true;
  let isWicket = false;

  if (random < 25) {
    runs = 0;
  } else if (random < 55) {
    runs = 1;
  } else if (random < 70) {
    runs = 2;
  } else if (random < 73) {
    runs = 3;
  } else if (random < 86) {
    runs = 4;
  } else if (random < 92) {
    runs = 6;
  } else if (random < 96) {
    isWicket = true;
  } else if (random < 99) {
    extras = 1;
    extraType = "wide";
    isLegal = false;
  } else {
    extras = 1;
    extraType = "no-ball";
    isLegal = false;
  }

  return {
    runs,
    extras,
    extraType,
    isLegal,
    isWicket
  };
}

// Convert legal deliveries into cricket overs
export function calculateOvers(legalBalls) {
  const completedOvers = Math.floor(legalBalls / 6);
  const remainingBalls = legalBalls % 6;

  return `${completedOvers}.${remainingBalls}`;
}

// Calculate current run rate
export function calculateRunRate(totalRuns, legalBalls) {
  if (legalBalls === 0) {
    return 0;
  }

  return Number(
    ((totalRuns * 6) / legalBalls).toFixed(2)
  );
}

// Check whether an innings has finished
export function isInningsComplete(
  legalBalls,
  wickets,
  totalOvers,
  totalRuns = 0,
  target = null
) {
  return (
    legalBalls >= totalOvers * 6 ||
    wickets >= 10 ||
    (target !== null && totalRuns >= target)
  );
}