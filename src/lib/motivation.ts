export function getMotivationalMessage(params: {
  completedToday: number;
  streakDays: number;
  latestQuizPct: number | null;
  totalCompletedSessions: number;
}): string {
  const { completedToday, streakDays, latestQuizPct, totalCompletedSessions } = params;

  if (latestQuizPct !== null && latestQuizPct < 50) {
    return "Don't worry about a tough quiz score—you're still learning. Let's review the questions you missed together and take it one step at a time.";
  }
  if (completedToday > 0) {
    return 'Great job! You completed your study session today. Small, consistent steps build real mastery.';
  }
  if (streakDays >= 3) {
    return `You have stayed consistent for ${streakDays} days in a row. You are building a steady learning habit!`;
  }
  if (totalCompletedSessions > 0) {
    return "You're getting stronger with every session. Pick up where you left off whenever you're ready.";
  }
  return 'Welcome to NEXORA STUDY! Set your first realistic goal and let us learn at a calm, comfortable pace.';
}

export function formatTime12h(time24: string): string {
  const [hStr, mStr = '00'] = time24.split(':');
  const h = Number(hStr);
  if (Number.isNaN(h)) return time24;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${h12}:${mStr.slice(0, 2)} ${suffix}`;
}
