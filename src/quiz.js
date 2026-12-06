export const roles = {
  po: 'Product Owner',
  pm: 'Product Manager',
  ai: 'AI Product Manager',
};

export const competencies = {
  discovery: 'Discovery',
  prioritisation: 'Prioritisation',
  metrics: 'Metrics',
  delivery: 'Delivery',
  stakeholders: 'Stakeholders',
  'ai-evaluation': 'AI evaluation',
  'ai-economics': 'AI economics',
  'ai-governance': 'AI governance',
};

export const roundSize = 8;
export const timeLimit = 25_000;
const basePoints = 75;
const speedPoints = 50;
const fullBonusThrough = 15_000;

export function shuffle(items) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index--) {
    const partner = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[partner]] = [shuffled[partner], shuffled[index]];
  }
  return shuffled;
}

export function createQuestionBank(questions) {
  const pools = Object.fromEntries(Object.keys(roles).map(role => [
    role, questions.filter(question => question.role === role),
  ]));
  const rotations = Object.fromEntries(Object.keys(roles).map(role => [
    role, {deck: [], lastRoundIds: new Set()},
  ]));

  function drawRound(role, missed = new Set()) {
    const rotation = rotations[role];
    const {deck, lastRoundIds} = rotation;
    const poolById = new Map(pools[role].map(question => [question.id, question]));
    const due = [...missed].filter(id => poolById.has(id)).slice(0, 2).map(id => poolById.get(id));
    const dueIds = new Set(due.map(question => question.id));
    rotation.deck = deck.filter(question => !dueIds.has(question.id));
    const next = rotation.deck;
    const freshCount = roundSize - due.length;

    if (next.length < freshCount) {
      const reserved = new Set([...dueIds, ...next.map(question => question.id)]);
      const candidates = shuffle(pools[role].filter(question => !reserved.has(question.id)));
      next.push(
        ...candidates.filter(question => !lastRoundIds.has(question.id)),
        ...candidates.filter(question => lastRoundIds.has(question.id))
      );
    }
    const round = [...due, ...next.splice(0, freshCount)];
    rotation.lastRoundIds = new Set(round.map(question => question.id));
    return round;
  }

  return { count: role => pools[role].length, drawRound };
}

export function competencyBreakdown(answers) {
  const breakdown = new Map();
  for (const {item, correct} of answers) {
    const row = breakdown.get(item.competency) ?? { competency: item.competency, right: 0, total: 0 };
    row.total++;
    if (correct) row.right++;
    breakdown.set(item.competency, row);
  }
  return [...breakdown.values()].sort((a, b) => (
    a.right / a.total - b.right / b.total || b.total - a.total || a.competency.localeCompare(b.competency)
  ));
}

export function createRound(role, name, timed, questions) {
  return { role, name, timed, questions, index: 0, answers: [], score: 0, deadline: 0 };
}

export function recordAnswer(round, choice, now) {
  if (round.answers.length > round.index) return null;

  const item = round.questions[round.index];
  const remaining = Math.max(0, round.deadline - now);
  const timedOut = round.timed && remaining === 0;
  const correct = !timedOut && choice === item.correct;
  const bonus = round.timed ? Math.round(speedPoints * Math.min(1, remaining / (timeLimit - fullBonusThrough))) : 0;
  const points = correct ? basePoints + bonus : 0;
  const answer = { item, index: timedOut ? null : choice, correct, timedOut, points };

  round.score += points;
  round.answers.push(answer);
  return answer;
}

export function maximumScore(round) {
  return round.questions.length * (basePoints + (round.timed ? speedPoints : 0));
}
