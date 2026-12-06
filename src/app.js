import { createCountdown } from './countdown.js';
import { missedQuestions, rememberMisses } from './preferences.js';
import { competencies, competencyBreakdown, createQuestionBank, createRound, maximumScore, recordAnswer, roles, roundSize, shuffle, timeLimit } from './quiz.js';
import { countUp, renderCompetencies, shareResult } from './results.js';
import questions from './questions.json';

const byId = id => document.getElementById(id);
const root = document.documentElement;
const themeToggle = byId('theme-toggle');
const themeColor = document.querySelector('meta[name="theme-color"]');
const themeKey = root.dataset.themeStorage;
const bank = createQuestionBank(questions);
const scoreFormat = new Intl.NumberFormat('en');
const motion = window.matchMedia('(prefers-reduced-motion: no-preference)');
const quiz = byId('quiz');
const options = byId('options');
const countdown = createCountdown({
  timer: byId('timer'),
  label: byId('timer-text'),
  fill: byId('timer-fill'),
  alert: byId('timer-alert'),
  onExpire: () => submitAnswer(null),
});
let selectedRole;
let round;
let screen = 'home';
let transition;

function applyTheme(theme) {
  root.dataset.theme = theme;
  themeToggle.setAttribute('aria-pressed', String(theme === 'dark'));
  themeColor.content = getComputedStyle(root).getPropertyValue('--canvas').trim();
}

function selectScreen(id, onShow) {
  const previous = screen;
  screen = id;
  transition?.skipTransition();
  const swap = () => {
    for (const name of ['home', 'quiz', 'results']) byId(name).hidden = name !== id;
    window.scrollTo(0, 0);
    onShow();
  };
  if (previous !== id && motion.matches && document.startViewTransition) {
    transition = document.startViewTransition(swap);
  } else {
    swap();
  }
}

function chooseRole(role) {
  selectedRole = role;
  byId('selected-role').textContent = roles[role];
  byId('role-summary').textContent = bank.count(role) + ' scenarios · ' + roundSize + ' per round';
  byId('role-picker').hidden = true;
  byId('role-settings').hidden = false;
  byId('selected-role').focus();
}

function changeRole() {
  selectedRole = undefined;
  byId('role-settings').hidden = true;
  byId('role-picker').hidden = false;
  selectScreen('home', () => byId('scope-title').focus());
}

function startRound() {
  if (!selectedRole || screen === 'quiz') return;
  round = createRound(
    selectedRole,
    byId('player').value.trim(),
    !byId('practice').checked,
    bank.drawRound(selectedRole, missedQuestions)
  );
  selectScreen('quiz', renderQuestion);
}

function updateProgress() {
  const correct = round.answers.filter(answer => answer.correct).length;
  const answered = round.answers.length;
  byId('current-score').textContent = scoreFormat.format(round.score);
  byId('current-correct').textContent = correct;
  const progress = byId('progress');
  progress.setAttribute('aria-valuenow', String(answered));
  progress.setAttribute('aria-valuetext', answered + ' of ' + roundSize + ' answered, ' + correct + ' correct');
  for (const [index, pip] of [...progress.children].entries()) {
    const answer = round.answers[index];
    pip.dataset.state = answer ? (answer.correct ? 'ok' : 'miss') : '';
  }
}

function renderQuestion() {
  const item = round.questions[round.index];
  countdown.clear();
  byId('feedback').hidden = true;
  byId('question-meta').textContent = roles[round.role] + ' · Decision ' + (round.index + 1) + ' of ' + roundSize;
  byId('question').textContent = item.prompt;
  byId('timer').hidden = !round.timed;

  const choices = shuffle(item.options.map((text, index) => ({text, index})));
  const buttons = choices.map((choice, position) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'option';
    button.dataset.option = choice.index;
    const number = document.createElement('kbd');
    number.className = 'option-number';
    number.textContent = position + 1;
    const text = document.createElement('span');
    text.textContent = choice.text;
    button.append(number, text);
    button.addEventListener('click', () => {
      if (button.getAttribute('aria-disabled') !== 'true') submitAnswer(choice.index);
    });
    return button;
  });
  options.replaceChildren(...buttons);
  updateProgress();
  byId('question').focus({preventScroll: true});
  if (round.timed) {
    round.deadline = performance.now() + timeLimit;
    countdown.start(round.deadline, timeLimit);
  }
}

function submitAnswer(index) {
  const answer = recordAnswer(round, index, performance.now());
  if (!answer) return;
  const {item, timedOut, correct, points} = answer;
  countdown.stop(timedOut);

  for (const button of options.children) {
    button.setAttribute('aria-disabled', 'true');
    const optionIndex = Number(button.dataset.option);
    const best = optionIndex === item.correct;
    if (best || optionIndex === answer.index) {
      const status = document.createElement('span');
      status.className = 'choice-status';
      button.classList.add(best ? 'is-correct' : 'is-incorrect');
      status.textContent = best ? 'Best answer' : 'Your answer';
      button.append(status);
    }
  }

  const feedback = byId('feedback');
  feedback.dataset.outcome = timedOut ? 'timeout' : correct ? 'correct' : 'missed';
  byId('verdict').textContent = timedOut ? 'Time’s up' : correct ? 'Correct call' : 'Review this call';
  byId('rationale').textContent = item.why;
  byId('feedback-points').textContent = '+' + points + ' points';
  byId('next').textContent = round.answers.length === roundSize ? 'See results' : 'Next decision';
  feedback.hidden = false;
  updateProgress();
  byId('verdict').focus();
}

function nextQuestion() {
  if (round.answers.length <= round.index) return;
  if (round.answers.length === roundSize) {
    finishRound();
    return;
  }
  round.index++;
  renderQuestion();
  window.scrollTo(0, 0);
}

function finishRound() {
  if (screen !== 'quiz') return;
  rememberMisses(round.answers);
  const correct = round.answers.filter(answer => answer.correct).length;
  const breakdown = competencyBreakdown(round.answers);
  byId('result-title').textContent = round.name ? round.name + '’s round' : 'Round complete';
  const max = scoreFormat.format(maximumScore(round));
  byId('score-max').textContent = '/ ' + max;
  byId('score-accessible').textContent = scoreFormat.format(round.score) + ' of ' + max + ' points';
  const caption = roles[round.role] + ' · ' + correct + ' of ' + roundSize + ' correct' + (round.timed ? '' : ' · Untimed');
  byId('result-caption').textContent = correct === roundSize ? caption : caption + ' · Revisit ' + competencies[breakdown[0].competency];
  byId('share-status').textContent = '';
  renderCompetencies(byId('competencies'), breakdown);
  byId('reviews').replaceChildren(...round.answers.map(({item, index, correct, timedOut}, position) => {
    const review = document.createElement('details');
    const summary = document.createElement('summary');
    const status = correct ? 'Correct' : timedOut ? 'Timed out' : 'Missed';
    summary.textContent = (position + 1) + '. ' + item.skill + ' · ' + status;
    const prompt = document.createElement('p');
    prompt.textContent = item.prompt;
    const choice = document.createElement('p');
    choice.textContent = 'Your answer: ' + (timedOut ? 'No answer before time ran out.' : item.options[index]);
    const best = document.createElement('p');
    best.textContent = 'Best answer: ' + item.options[item.correct];
    const why = document.createElement('p');
    why.textContent = item.why;
    review.append(summary, prompt, choice, best, why);
    return review;
  }));
  selectScreen('results', () => {
    byId('result-title').focus({preventScroll: true});
    countUp(byId('result-score'), round.score, value => scoreFormat.format(value), motion);
  });
}

applyTheme(root.dataset.theme === 'dark' ? 'dark' : 'light');
themeToggle.addEventListener('click', () => {
  const theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  applyTheme(theme);
  try {
    localStorage.setItem(themeKey, theme);
  } catch {
    // Theme changes still work when storage is unavailable.
  }
});
byId('role-options').addEventListener('click', event => {
  const option = event.target.closest('button[data-role]');
  if (option) chooseRole(option.dataset.role);
});
byId('change-role').addEventListener('click', changeRole);
byId('result-change-role').addEventListener('click', changeRole);
byId('start-form').addEventListener('submit', event => {
  event.preventDefault();
  startRound();
});
byId('next').addEventListener('click', nextQuestion);
byId('again').addEventListener('click', startRound);
byId('share-result').addEventListener('click', async () => {
  const button = byId('share-result');
  button.setAttribute('aria-busy', 'true');
  button.disabled = true;
  try {
    const status = await shareResult({
      name: round.name,
      score: scoreFormat.format(round.score),
      max: scoreFormat.format(maximumScore(round)),
      role: roles[round.role],
      correct: round.answers.filter(answer => answer.correct).length,
      size: roundSize,
    });
    byId('share-status').textContent = status;
  } catch {
    byId('share-status').textContent = 'Could not create the result image. Try again.';
  } finally {
    button.disabled = false;
    button.removeAttribute('aria-busy');
  }
});
byId('sources-link').addEventListener('click', () => {
  byId('sources').open = true;
});

quiz.addEventListener('keydown', event => {
  if (screen !== 'quiz' || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
  const answered = round.answers.length > round.index;
  if (answered && event.key === 'Enter' && event.target === byId('verdict')) {
    event.preventDefault();
    nextQuestion();
  } else if (!answered && /^[1-4]$/.test(event.key)) {
    event.preventDefault();
    options.children[Number(event.key) - 1].click();
  }
});
