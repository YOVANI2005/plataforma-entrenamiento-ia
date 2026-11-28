// Adaptador de PRUEBAS: misma interfaz que el de MySQL pero sobre SQLite en memoria (node:sqlite).
import { DatabaseSync } from 'node:sqlite';

export function crearDbSqlite(esquemaSql) {
  const bd = new DatabaseSync(':memory:');
  bd.exec('PRAGMA foreign_keys = ON');
  bd.exec(esquemaSql);
  const api = {
    async query(sql, params = []) { return bd.prepare(sql).all(...params).map((f) => ({ ...f })); },
    async run(sql, params = []) {
      const r = bd.prepare(sql).run(...params);
      return { insertId: Number(r.lastInsertRowid), affectedRows: Number(r.changes) };
    },
    async transaction(fn) {
      bd.exec('BEGIN');
      try { const res = await fn(api); bd.exec('COMMIT'); return res; }
      catch (e) { bd.exec('ROLLBACK'); throw e; }
    },
    async close() { bd.close(); },
  };
  return api;
}
