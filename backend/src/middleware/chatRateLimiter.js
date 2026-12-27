const messageAttempts = new Map();

const WINDOW_MS = 10000;
const MAX_MESSAGES = 5;

export function chatRateLimiter(req, res, next) {
  const userId = req.user.id;
  const now = Date.now();

  const timestamps = (
    messageAttempts.get(userId) || []
  ).filter(time => now - time < WINDOW_MS);

  if (timestamps.length >= MAX_MESSAGES) {
    const retryAfter = Math.ceil(
      (WINDOW_MS - (now - timestamps[0])) / 1000
    );

    res.set("Retry-After", String(retryAfter));

    return res.status(429).json({
      message: "Too many messages. Please wait before sending again.",
      retryAfter
    });
  }

  timestamps.push(now);
  messageAttempts.set(userId, timestamps);

  next();
}

// Periodically remove expired entries
const cleanupTimer = setInterval(() => {
  const now = Date.now();

  for (const [userId, timestamps] of messageAttempts) {
    const active = timestamps.filter(
      time => now - time < WINDOW_MS
    );

    if (active.length === 0) {
      messageAttempts.delete(userId);
    } else {
      messageAttempts.set(userId, active);
    }
  }
}, 60000);

cleanupTimer.unref();