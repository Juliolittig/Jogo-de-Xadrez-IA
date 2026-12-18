import { formatEvaluation } from '../chess/GameAnalysis.js';

const NS = 'http://www.w3.org/2000/svg';
export function chartValue(score) {
  if (!score) return null;
  if (score.type === 'mate') return score.value < 0 ? -6 : 6;
  return Math.max(-6, Math.min(6, score.value / 100));
}

export function renderEvaluationChart(container, rows, onReview, canReview) {
  container.replaceChildren();
  if (!rows.length) return;
  const scores = [rows[0].before.score, ...rows.map((row) => row.after.score)];
  const values = scores.map(chartValue);
  const width = 600, height = 174, left = 38, right = 588, top = 12, bottom = 148;
  const x = (i) => left + i * (right - left) / Math.max(1, scores.length - 1);
  const y = (v) => top + (6 - v) / 12 * (bottom - top);
  function svg(tag, attributes, text) {
    const element = document.createElementNS(NS, tag);
    for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
    if (text !== undefined) element.textContent = text;
    return element;
  }
  const chart = svg('svg', { viewBox: '0 0 ' + width + ' ' + height, role: 'img', 'aria-label': 'Gráfico da vantagem das brancas e das negras ao longo da partida' });
  chart.append(svg('rect', { x: left, y: top, width: right-left, height: (bottom-top)/2, fill: '#416c63', opacity: 0.55 }));
  chart.append(svg('rect', { x: left, y: y(0), width: right-left, height: (bottom-top)/2, fill: '#583e42', opacity: 0.55 }));
  for (const value of [-6, -3, 0, 3, 6]) {
    chart.append(svg('line', { x1: left, x2: right, y1: y(value), y2: y(value), stroke: value === 0 ? '#cbb98a' : '#729094', 'stroke-width': value === 0 ? 1.5 : 0.6 }));
    chart.append(svg('text', { x: left-5, y: y(value)+4, fill: '#c1d5d6', 'font-size': 11, 'text-anchor': 'end' }, value > 0 ? '+' + value : value));
  }
  let path = '', connected = false;
  values.forEach((value, i) => {
    if (value === null) { connected = false; return; }
    path += (connected ? ' L' : ' M') + x(i) + ' ' + y(value);
    connected = true;
  });
  chart.append(svg('path', { d: path, class: 'evaluation-line', pathLength: 1, fill: 'none', stroke: '#ead193', 'stroke-width': 2.5, 'stroke-linejoin': 'round' }));
  const marker = svg('circle', { r: 4.5, fill: '#fff1bb', stroke: '#16323b', 'stroke-width': 1.5 });
  chart.append(marker);
  const label = document.createElement('p');
  label.className = 'chart-position';
  label.setAttribute('role', 'status');
  const range = document.createElement('input');
  range.type = 'range';
  range.min = '0';
  range.max = String(scores.length - 1);
  range.value = range.max;
  range.setAttribute('aria-label', 'Escolher posição no gráfico');
  const review = document.createElement('button');
  review.type = 'button';
  review.textContent = 'Ver posição no tabuleiro';
  review.disabled = !canReview;
  function update() {
    const index = Number(range.value);
    const value = values[index];
    marker.setAttribute('visibility', value === null ? 'hidden' : 'visible');
    marker.setAttribute('cx', x(index));
    marker.setAttribute('cy', y(value ?? 0));
    label.textContent = (index === 0 ? 'Posição inicial' : 'Após ' + index + (index === 1 ? ' lance' : ' lances')) + ' · ' + formatEvaluation(scores[index]);
  }
  range.addEventListener('input', update);
  review.addEventListener('click', () => onReview(Number(range.value)));
  container.append(chart, range, label, review);
  update();
}
