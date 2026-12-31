import { createHash } from 'node:crypto';
import { existsSync,readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { ownerKey } from './license-owner.mjs';

const owners = new WeakMap();
export function rememberProvider(payload, owner) {
  owners.set(payload, ownerKey(owner));
  return payload;
}
export function completed({payload, deliveryId, installationId}, start, path='/data') {
  const source = owners.get(payload);
  if (!source || !installationId || !deliveryId || !source.startsWith('https://api.github.com:')) return;
  const marker = path+'/peerivo-billing-enabled';
  if (!existsSync(marker) || readFileSync(marker,'utf8').trim() !== source) return;
  const id = createHash('sha256').update(JSON.stringify([source, installationId, deliveryId])).digest('hex');
  const db = new DatabaseSync(path+'/review-usage.sqlite');
  try {
    db.exec('PRAGMA busy_timeout=1000; CREATE TABLE IF NOT EXISTS completed_reviews(id TEXT PRIMARY KEY, source TEXT, start INTEGER, finish INTEGER) STRICT');
    db.prepare('INSERT OR IGNORE INTO completed_reviews VALUES(?,?,?,?)').run(id,source,start,Date.now());
  } finally { db.close(); }
}
