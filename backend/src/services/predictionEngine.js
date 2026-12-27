export const PREDICTION_RANGES = [
  "0-5",
  "6-10",
  "11+"
];

export function getRunRange(runs) {
  if (runs <= 5) return "0-5";
  if (runs <= 10) return "6-10";
  return "11+";
}

export function calculatePoints(prediction, actualRuns) {
  const actualRange = getRunRange(actualRuns);

  const predictedIndex =
    PREDICTION_RANGES.indexOf(prediction);

  const actualIndex =
    PREDICTION_RANGES.indexOf(actualRange);

  if (predictedIndex === -1) return 0;

  const difference = Math.abs(
    predictedIndex - actualIndex
  );

  if (difference === 0) return 10;
  if (difference === 1) return 3;

  return 0;
}

export async function resolvePredictions(
  client,
  matchId,
  cycle,
  innings,
  overNumber
) {
  const result = await client.query(
    `SELECT COALESCE(SUM(runs + extras), 0)::int AS runs
     FROM balls
     WHERE match_id = $1
       AND cycle = $2
       AND innings = $3
       AND over_number = $4`,
    [matchId, cycle, innings, overNumber]
  );

  const actualRuns = result.rows[0].runs;

  const predictions = await client.query(
    `SELECT id, prediction
     FROM predictions
     WHERE match_id = $1
       AND cycle = $2
       AND innings = $3
       AND over_number = $4
       AND is_resolved = FALSE
     FOR UPDATE`,
    [matchId, cycle, innings, overNumber]
  );

  for (const prediction of predictions.rows) {
    const points = calculatePoints(
      prediction.prediction,
      actualRuns
    );

    await client.query(
      `UPDATE predictions
       SET points = $1, is_resolved = TRUE
       WHERE id = $2`,
      [points, prediction.id]
    );
  }

  return {
    overNumber,
    actualRuns,
    actualRange: getRunRange(actualRuns),
    resolvedCount: predictions.rows.length
  };
}