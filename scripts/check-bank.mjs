import { readFile } from 'node:fs/promises';
import { competencies, roles, roundSize } from '../src/quiz.js';

const bank = JSON.parse(await readFile(new URL('../src/questions.json', import.meta.url), 'utf8'));
const ids = new Set();
const counts = Object.fromEntries(Object.keys(roles).map(role => [role, {total: 0, longest: 0}]));
const hasText = value => typeof value === 'string' && value.trim().length > 0;

for (const question of bank) {
  const {id, role, competency, correct, options, prompt, skill, source, why} = question;
  if (!Object.hasOwn(roles, role)) throw new Error(`${id}: unknown role`);
  if (!hasText(id) || !id.startsWith(role + '-') || ids.has(id)) throw new Error(`Invalid or duplicate ID: ${id}`);
  ids.add(id);
  if (!Object.hasOwn(competencies, competency)) throw new Error(`${id}: unknown competency`);
  if (![prompt, skill, source, why].every(hasText)) throw new Error(`${id}: missing text or source`);
  if (!Array.isArray(options) || options.length !== 4 || !options.every(hasText) ||
      new Set(options.map(option => option.trim().toLowerCase())).size !== 4) {
    throw new Error(`${id}: needs four distinct non-empty options`);
  }
  if (!Number.isInteger(correct) || correct < 0 || correct >= options.length) throw new Error(`${id}: invalid correct index`);

  const lengths = options.map(option => option.trim().length);
  const mean = lengths.reduce((total, length) => total + length, 0) / lengths.length;
  if (lengths.some(length => Math.abs(length - mean) > .15 * mean)) {
    throw new Error(`${id}: lengths must be within 15% of the option mean`);
  }
  counts[role].total++;
  if (lengths[correct] === Math.max(...lengths)) counts[role].longest++;
}

let longest = 0;
for (const [role, count] of Object.entries(counts)) {
  if (count.total < roundSize) throw new Error(`${role}: needs at least ${roundSize} questions`);
  if (count.longest / count.total > .4) throw new Error(`${role}: the answer is longest more than 40% of the time`);
  longest += count.longest;
  console.log(`${roles[role]}: ${count.total} questions, ${Math.round(count.longest / count.total * 100)}% correct options longest or tied`);
}
console.log(`Entire bank: ${Math.round(longest / bank.length * 100)}% correct options longest or tied (${longest}/${bank.length})`);
