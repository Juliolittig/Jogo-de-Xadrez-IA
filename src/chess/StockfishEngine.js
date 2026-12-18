// O motor UCI roda em um Web Worker. Cancelar encerra o cálculo imediatamente.
export const LEVELS = [
  { label: 'Iniciante', skill: 0, time: 250 },
  { label: 'Casual', skill: 4, time: 450 },
  { label: 'Intermediário', skill: 9, time: 800 },
  { label: 'Avançado', skill: 14, time: 1400 },
  { label: 'Mestre', skill: 20, time: 2500 }
];

export function parseUciMove(text) {
  const match = /^([a-h][1-8])([a-h][1-8])([qrbn])?$/.exec(text ?? '');
  return match ? { from: match[1], to: match[2], ...(match[3] ? { promotion: match[3] } : {}) } : null;
}

export function parseInfo(line) {
  if (!line.startsWith('info ') || !/\bscore (cp|mate) -?\d+/.test(line) ||
      /\b(lowerbound|upperbound)\b/.test(line) || /\bmultipv (?!1\b)/.test(line)) return null;
  const score = /\bscore (cp|mate) (-?\d+)/.exec(line);
  const depth = /\bdepth (\d+)/.exec(line);
  const pv = /\bpv (.+)$/.exec(line);
  return {
    score: { type: score[1], value: Number(score[2]) },
    depth: depth ? Number(depth[1]) : 0,
    pv: pv ? pv[1].trim().split(/\s+/) : []
  };
}

export class StockfishEngine {
  constructor(url, workerFactory = (path) => new Worker(path)) {
    this.url = url;
    this.workerFactory = workerFactory;
    this.worker = null;
    this.initialized = false;
    this.busy = false;
    this.cancel = null;
  }

  terminate() {
    this.worker?.terminate();
    this.worker = null;
    this.initialized = false;
  }

  dispose() {
    this.cancel?.();
    this.terminate();
  }

  search(fen, { skill = 20, time = 800, signal } = {}) {
    if (this.busy) return Promise.reject(new Error('O motor já está calculando.'));
    if (signal?.aborted) return Promise.reject(new DOMException('Cancelado', 'AbortError'));
    if (typeof fen !== 'string' || /[\r\n]/.test(fen)) return Promise.reject(new Error('FEN inválida.'));
    this.busy = true;

    return new Promise((resolve, reject) => {
      let timer;
      let phase;
      let info = null;
      let settled = false;

      const cleanup = () => {
        clearTimeout(timer);
        signal?.removeEventListener('abort', abort);
        if (this.worker) {
          this.worker.onmessage = null;
          this.worker.onerror = null;
        }
        this.busy = false;
        this.cancel = null;
      };
      const fail = (error) => {
        if (settled) return;
        settled = true;
        cleanup();
        this.terminate();
        reject(error);
      };
      const abort = () => fail(new DOMException('Cancelado', 'AbortError'));
      this.cancel = abort;
      signal?.addEventListener('abort', abort, { once: true });

      const send = (command) => this.worker.postMessage(command);
      const prepare = () => {
        phase = 'ready';
        send('setoption name Skill Level value ' + Math.max(0, Math.min(20, Math.floor(skill))));
        send('isready');
      };

      try {
        if (!this.worker) this.worker = this.workerFactory(this.url);
        timer = setTimeout(() => fail(new Error('O motor excedeu o tempo de resposta.')), Math.max(30000, time + 15000));
        this.worker.onerror = () => fail(new Error('Não foi possível carregar o Stockfish.'));
        this.worker.onmessage = (event) => {
          try {
            for (const line of String(event.data).split('\n')) {
              if (settled) break;
              if (phase === 'uci' && line.trim() === 'uciok') {
                this.initialized = true;
                prepare();
              } else if (phase === 'ready' && line.trim() === 'readyok') {
                phase = 'search';
                send('position fen ' + fen);
                send('go movetime ' + Math.max(50, Math.floor(time)));
              } else if (phase === 'search') {
                const parsed = parseInfo(line);
                if (parsed && (!info || parsed.depth >= info.depth)) info = parsed;
                if (line.startsWith('bestmove ')) {
                  settled = true;
                  const move = parseUciMove(line.split(/\s+/)[1]);
                  cleanup();
                  resolve({ move, info });
                }
              }
            }
          } catch (error) { fail(error); }
        };
        if (this.initialized) prepare();
        else { phase = 'uci'; send('uci'); }
      } catch (error) { fail(error); }
    });
  }
}
