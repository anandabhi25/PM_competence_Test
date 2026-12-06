import { competencies } from './quiz.js';

export function renderCompetencies(list, breakdown) {
  list.replaceChildren(...breakdown.map(({competency, right, total}) => {
    const row = document.createElement('li');
    const heading = document.createElement('div');
    heading.className = 'skill-label';
    const name = document.createElement('span');
    name.textContent = competencies[competency];
    const value = document.createElement('strong');
    value.textContent = right + ' of ' + total;
    const track = document.createElement('span');
    track.className = 'skill-bar';
    track.setAttribute('aria-hidden', 'true');
    const fill = document.createElement('i');
    fill.style.setProperty('--ratio', right / total);
    heading.append(name, value);
    track.append(fill);
    row.append(heading, track);
    return row;
  }));
}

export function countUp(element, score, format, motion) {
  if (!motion.matches || score === 0) {
    element.textContent = format(score);
    return;
  }
  element.textContent = '0';
  const started = performance.now();
  function step(now) {
    const progress = Math.min(1, (now - started) / 680);
    element.textContent = format(Math.round(score * (1 - (1 - progress) ** 3)));
    if (progress < 1 && motion.matches) requestAnimationFrame(step);
    else element.textContent = format(score);
  }
  requestAnimationFrame(step);
}

export async function shareResult({ name, score, max, role, correct, size }) {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#141722';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#cbff00';
  ctx.fillRect(72, 70, 28, 5);
  ctx.font = '700 34px system-ui, sans-serif';
  ctx.fillText('Product Judgement Challenge', 72, 128, 1056);
  ctx.font = '800 146px system-ui, sans-serif';
  ctx.fillText(String(score), 64, 320, 1056);
  ctx.fillStyle = '#f6f8ff';
  ctx.font = '650 39px system-ui, sans-serif';
  ctx.fillText('of ' + max + ' points · ' + role, 72, 388, 1056);
  ctx.font = '500 34px system-ui, sans-serif';
  ctx.fillText(correct + ' of ' + size + ' correct' + (name ? ' · ' + name : ''), 72, 478, 1056);
  ctx.fillStyle = '#c2cbdf';
  ctx.font = '500 24px system-ui, sans-serif';
  ctx.fillText('Practice round', 72, 556, 1056);

  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob(image => image ? resolve(image) : reject(new Error('Could not create result image')), 'image/png');
  });
  const file = new File([blob], 'product-judgement-result.png', { type: 'image/png' });
  if (navigator.canShare?.({files: [file]}) && navigator.share) {
    try {
      await navigator.share({ files: [file], title: 'Product Judgement Challenge' });
      return 'Result image shared.';
    } catch (error) {
      if (error.name === 'AbortError') return '';
    }
  }

  const url = URL.createObjectURL(blob);
  const download = document.createElement('a');
  download.href = url;
  download.download = file.name;
  download.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'Result image downloaded.';
}
