import { readStorage, writeStorage } from '../storage.js';

const KEY = 'xadrez3d.training.v2';
const OLD_KEY = 'xadrez3d.training.v1';
const DAY = 86400000;
const intervals = [1, 3, 7, 14, 30];

export function updateRecord(previous = {}, success, now = Date.now()) {
  const record = {
    attempts: (previous.attempts || 0) + 1,
    errors: (previous.errors || 0) + (success ? 0 : 1),
    streak: success ? (previous.streak || 0) + 1 : 0,
    solvedAt: previous.solvedAt || 0,
    dueAt: now
  };
  if (success) {
    record.solvedAt = record.solvedAt || now;
    record.dueAt = now + (previous.errors && !previous.streak ? 10 * 60000
      : intervals[Math.min(record.streak - 1, intervals.length - 1)] * DAY);
  }
  return record;
}

export class TrainingProgress {
  constructor() {
    const stored = readStorage(KEY);
    this.records = stored && typeof stored === 'object' && !Array.isArray(stored) ? stored : {};
    if (!stored) {
      const old = readStorage(OLD_KEY);
      if (Array.isArray(old)) for (const index of old) {
        if (Number.isInteger(index) && index >= 0 && index < 8) {
          this.records['e' + String(index + 1).padStart(2, '0')] = updateRecord({}, true);
        }
      }
      writeStorage(KEY, this.records);
    }
  }

  record(id, success) {
    this.records[id] = updateRecord(this.records[id], success);
    writeStorage(KEY, this.records);
  }

  solved(id) { return Boolean(this.records[id]?.solvedAt); }
  due(id, now = Date.now()) { return Boolean(this.records[id] && this.records[id].dueAt <= now); }
  needsReview(id, now = Date.now()) {
    const record = this.records[id];
    return Boolean(record && (this.due(id, now) || (!record.streak && record.errors)));
  }
}
