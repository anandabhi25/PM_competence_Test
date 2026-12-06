const missedKey = 'product-judgement-missed';

function readMisses() {
  try {
    const stored = JSON.parse(localStorage.getItem(missedKey) || '[]');
    if (Array.isArray(stored)) return new Set(stored.filter(id => typeof id === 'string'));
  } catch {
    // Practice can continue when browser storage is unavailable.
  }
  return new Set();
}

export const missedQuestions = readMisses();

export function rememberMisses(answers) {
  for (const {item, correct} of answers) {
    missedQuestions.delete(item.id);
    if (!correct) missedQuestions.add(item.id);
  }
  try {
    localStorage.setItem(missedKey, JSON.stringify([...missedQuestions]));
  } catch {
    // Keep retry practice available for the current page session.
  }
}
