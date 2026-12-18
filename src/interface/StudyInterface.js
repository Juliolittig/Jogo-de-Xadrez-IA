import { Chess } from 'chess.js';
import { renderEvaluationChart } from './EvaluationChart.js';
import { formatEvaluation } from '../chess/GameAnalysis.js';
import { notation } from './GameInterface.js';

const $ = (selector) => document.querySelector(selector);

export class StudyInterface {
  bind(actions) {
    $('#hint').addEventListener('click', actions.hint);
    $('#analyze').addEventListener('click', actions.analyze);
    $('#retry-ai').addEventListener('click', actions.retry);
    $('#analysis-dialog').addEventListener('close', actions.closeAnalysis);
    $('#review-prev').addEventListener('click', () => actions.navigate(-1));
    $('#review-next').addEventListener('click', () => actions.navigate(1));
    $('#review-exit').addEventListener('click', actions.exitReview);
  }

  mode(settings, humanTurn, outcome, hasMoves) {
    $('#match-mode').textContent = settings.mode === 'computer' ? 'PARTIDA CONTRA IA' : 'PARTIDA LOCAL';
    $('#mode-label').textContent = settings.mode === 'computer' ? 'Contra a IA' : 'Mesa local';
    $('#opponent').textContent = settings.mode === 'computer' ? 'Modo de jogo' : 'Jogar com IA';
    $('#hint').disabled = !humanTurn || Boolean(outcome);
    $('#analyze').disabled = !hasMoves;
  }

  progress(done, total) {
    const progress = $('#analysis-progress');
    progress.max = total;
    progress.value = done;
    $('#analysis-status').textContent = 'Avaliando posição ' + done + ' de ' + total + '.';
  }

  openAnalysis() {
    $('#analysis-results').replaceChildren();
    $('#evaluation-chart').replaceChildren();
    $('#evaluation-section').hidden = true;
    this.progress(0, 1);
    $('#analysis-dialog').showModal();
  }

  analysisError() {
    $('#analysis-status').textContent = 'Não foi possível concluir a análise. Feche a janela e tente novamente.';
  }

  results(rows, onReview, canReview) {
    $('#analysis-progress').value = $('#analysis-progress').max;
    $('#analysis-status').textContent = 'Análise concluída. As classificações são estimativas.';
    $('#evaluation-section').hidden = false;
    renderEvaluationChart($('#evaluation-chart'), rows, onReview, canReview);
    const table = document.createElement('table');
    const head = table.createTHead().insertRow();
    for (const title of ['Lance', 'Avaliação', 'Classificação', 'Alternativa', 'Revisão']) {
      const cell = document.createElement('th');
      cell.scope = 'col';
      cell.textContent = title;
      head.append(cell);
    }
    const body = table.createTBody();
    rows.forEach((entry, index) => {
      const row = body.insertRow();
      const { move, before, after, label } = entry;
      const number = move.before.split(' ')[5];
      row.insertCell().textContent = number + (move.color === 'w' ? '. ' : '... ') + notation(move.san);
      row.insertCell().textContent = formatEvaluation(after.score);
      const classification = row.insertCell();
      classification.textContent = label;
      if (label === 'Erro grave') classification.className = 'blunder';
      else if (label !== 'Bom lance') classification.className = 'inaccuracy';
      const alternative = row.insertCell();
      if (before.best) {
        try {
          const chess = new Chess(move.before);
          alternative.textContent = notation(chess.move(before.best).san);
        } catch { alternative.textContent = '—'; }
      } else alternative.textContent = '—';
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = 'Ver';
      button.disabled = !canReview;
      button.addEventListener('click', () => onReview(index + 1));
      row.insertCell().append(button);
    });
    $('#analysis-results').replaceChildren(table);
  }

  review(index, total) {
    $('#review-bar').hidden = false;
    $('#review-label').textContent = 'Posição ' + index + ' / ' + total;
    $('#review-prev').disabled = index === 0;
    $('#review-next').disabled = index === total;
  }

  exitReview() { $('#review-bar').hidden = true; }
}
