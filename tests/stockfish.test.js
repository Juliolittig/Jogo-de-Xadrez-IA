import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, copyFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { Chess } from 'chess.js';
import { StockfishEngine, parseInfo, parseUciMove } from '../src/chess/StockfishEngine.js';
import { analyzeGame, classifyLoss, whiteScore } from '../src/chess/GameAnalysis.js';

test('interpreta movimentos UCI e avaliações com limites', () => {
  assert.deepEqual(parseUciMove('a7a8n'), { from: 'a7', to: 'a8', promotion: 'n' });
  assert.equal(parseUciMove('(none)'), null);
  assert.equal(parseInfo('info depth 12 score cp 42 lowerbound'), null);
  assert.deepEqual(parseInfo('info depth 12 score cp 42 pv e2e4 e7e5'), {
    depth: 12, score: { type: 'cp', value: 42 }, pv: ['e2e4', 'e7e5']
  });
  assert.deepEqual(whiteScore({ type: 'cp', value: 60 }, 'b'), { type: 'cp', value: -60 });
  assert.equal(classifyLoss({ type: 'cp', value: 200 }, { type: 'cp', value: 20 }, 'w').label, 'Erro');
});

test('cancelar encerra o worker e permite uma nova busca', async () => {
  const workers = [];
  const engine = new StockfishEngine('test', () => {
    const worker = { postMessage() {}, terminate() { this.terminated = true; } };
    workers.push(worker);
    return worker;
  });
  const abort = new AbortController();
  const pending = engine.search(new Chess().fen(), { signal: abort.signal });
  abort.abort();
  await assert.rejects(pending, { name: 'AbortError' });
  assert.equal(workers[0].terminated, true);
  assert.equal(engine.busy, false);
  engine.dispose();
});

// Adaptador de processo para testar o mesmo protocolo UCI com o motor WASM distribuído.
test('Stockfish distribuído calcula lances legais e analisa posições', { timeout: 30000 }, async () => {
  const dir = await mkdtemp(join(tmpdir(), 'xadrez-engine-'));
  const name = 'stockfish-19-lite-single';
  let engine;
  try {
    for (const ext of ['js', 'wasm']) {
      await copyFile(new URL('../public/engine/' + name + '.' + ext, import.meta.url), join(dir, name + '.' + ext));
    }
    await writeFile(join(dir, 'package.json'), '{"type":"commonjs"}');
    engine = new StockfishEngine(join(dir, name + '.js'), (path) => {
      const child = spawn(process.execPath, [path], { stdio: ['pipe', 'pipe', 'pipe'] });
      const worker = {
        onmessage: null, onerror: null,
        postMessage(command) { child.stdin.write(command + '\n'); },
        terminate() { child.kill(); }
      };
      let buffer = '';
      child.stdout.on('data', (chunk) => {
        buffer += chunk.toString();
        const lines = buffer.split('\n');
        buffer = lines.pop();
        for (const line of lines) worker.onmessage?.({ data: line });
      });
      child.on('error', () => worker.onerror?.());
      child.stderr.on('data', () => {});
      return worker;
    });
    const chess = new Chess();
    const result = await engine.search(chess.fen(), { skill: 4, time: 150 });
    assert.ok(result.info?.score);
    assert.ok(chess.move(result.move));
    const history = chess.history({ verbose: true });
    const analysis = await analyzeGame(engine, history, history[0].before, { time: 100 });
    assert.equal(analysis.length, 1);
    assert.ok(analysis[0].before.score);
    assert.ok(analysis[0].after.score);
  } finally {
    engine?.dispose();
    await rm(dir, { recursive: true, force: true });
  }
});

test('adversário respeita cor e nível configurados', async () => {
  const { createPlayers } = await import('../src/chess/ComputerPlayer.js');
  let options;
  const engine = { async search(fen, settings) {
    options = { fen, ...settings };
    return { move: { from: 'e2', to: 'e4' } };
  } };
  const players = createPlayers({ mode: 'computer', humanColor: 'b', level: 3 }, engine);
  const signal = new AbortController().signal;
  assert.equal(players.isHuman('b'), true);
  assert.equal(players.isHuman('w'), false);
  assert.deepEqual(await players.chooseMove('w', { fen: 'fen', signal }), { from: 'e2', to: 'e4' });
  assert.equal(options.skill, 14);
  assert.equal(options.time, 1400);
  assert.equal(options.signal, signal);
});
