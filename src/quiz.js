export const roles = {
  po: 'Product Owner',
  pm: 'Product Manager',
  ai: 'AI Product Manager',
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

  function drawRound(role) {
    const rotation = rotations[role];
    const {deck, lastRoundIds} = rotation;
    if (deck.length < roundSize) {
      const reserved = new Set(deck.map(question => question.id));
      const candidates = shuffle(pools[role].filter(question => !reserved.has(question.id)));
      deck.push(
        ...candidates.filter(question => !lastRoundIds.has(question.id)),
        ...candidates.filter(question => lastRoundIds.has(question.id))
      );
    }
    const round = deck.splice(0, roundSize);
    rotation.lastRoundIds = new Set(round.map(question => question.id));
    return round;
  }

  return { count: role => pools[role].length, drawRound };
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
