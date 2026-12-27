export function getFallbackAnswer(question, context) {
  const q = question.toLowerCase().trim();

  const score = context.scoreboard;
  const chase = context.chase;
  const team = context.battingTeam;

  // Current score
  if (
    /^(what is |what's )?(the )?(current |live |match )*score\??$/.test(q)
  ) {
    return `${team} is currently ${score.runs}/${score.wickets} after ${score.overs} overs.`;
  }

  // Required run rate
  if (q.includes("required run rate")) {
    if (chase.target === null) {
      return "The target has not been set yet. The first innings is in progress.";
    }

    if (chase.requiredRunRate === null) {
      return "The required run rate is unavailable because no scheduled balls remain.";
    }

    return `${team} requires ${chase.requiredRunRate} runs per over to reach the target.`;
  }

  // Current run rate
  if (
    /^(what is |what's )?(the )?(current )?run rate\??$/.test(q)
  ) {
    return `${team}'s current run rate is ${score.runRate} runs per over.`;
  }

  // Chase information
  if (
    q === "how many runs are needed to win?" ||
    q === "how many runs are needed to win" ||
    q === "what is the target?"
  ) {
    if (chase.target === null) {
      return "The first innings is currently in progress. The target will be set after this innings.";
    }

    if (chase.runsRequired === 0) {
      return `${team} has reached the target of ${chase.target} runs.`;
    }

    if (
      chase.ballsRemaining === 0 ||
      score.wickets >= 10
    ) {
      return `${team}'s chase has ended without reaching the target.`;
    }

    return `${team} needs ${chase.runsRequired} runs from ${chase.ballsRemaining} scheduled balls to reach the target of ${chase.target}.`;
  }

  // Last completed over
  if (
    q === "what happened in the last over?" ||
    q === "what happened in the last over"
  ) {
    const completedOvers = Math.floor(
      score.legalBalls / 6
    );

    if (completedOvers === 0) {
      return "No complete over has been bowled in the current innings yet.";
    }

    const overNumber = completedOvers - 1;

    const deliveries = context.recentDeliveries.filter(
      ball => ball.over_number === overNumber
    );

    const legalBalls = deliveries.filter(
      ball => ball.is_legal
    ).length;

    if (
      legalBalls !== 6 ||
      deliveries[0]?.ball_number !== 1
    ) {
      return "Complete data for the last over is not available in the current snapshot.";
    }

    const runs = deliveries.reduce(
      (sum, ball) => sum + ball.runs + ball.extras,
      0
    );

    const wickets = deliveries.filter(
      ball => ball.is_wicket
    ).length;

    return `In the last completed over (Over ${overNumber + 1}), ${team} scored ${runs} runs and lost ${wickets} wicket(s).`;
  }

  // Current innings statistics
  if (q === "how many sixes have been scored?") {
    return `${team} has scored ${score.sixes} sixes in the current innings.`;
  }

  if (q === "how many fours have been scored?") {
    return `${team} has scored ${score.fours} fours in the current innings.`;
  }

  if (q === "how many wickets have fallen?") {
    return `${team} has lost ${score.wickets} wickets in the current innings.`;
  }

  return null;
}