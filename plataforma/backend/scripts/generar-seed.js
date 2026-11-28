// Genera database/03_seed_retos.sql a partir de database/retos.seed.json
// Uso: npm run seed:sql
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const aqui = dirname(fileURLToPath(import.meta.url));
const base = join(aqui, '..', '..', 'database');
const retos = JSON.parse(readFileSync(join(base, 'retos.seed.json'), 'utf8'));
const q = (v) => (v === null || v === undefined ? 'NULL' : `'${String(v).replace(/\\/g, '\\\\').replace(/'/g, "''")}'`);
const j = (v) => (v === null || v === undefined ? 'NULL' : q(JSON.stringify(v)));

let sql = `-- =====================================================================
-- 03_seed_retos.sql : datos semilla de retos (GENERADO desde retos.seed.json)
-- No editar a mano: modificar el JSON y ejecutar  npm run seed:sql
-- Es idempotente (INSERT IGNORE sobre el título único).
-- Los usuarios de prueba se crean con  npm run seed:usuarios  (la contraseña se
-- cifra con scrypt desde la aplicación; no se guardan hashes escritos a mano).
-- =====================================================================
USE uniajc_ia_training;

`;
for (const r of retos) {
  sql += `INSERT IGNORE INTO retos (titulo, enunciado, nivel_dificultad, lenguaje, funcion_objetivo, contexto_rag, casos_prueba, patrones_prohibidos)
VALUES (${q(r.titulo)}, ${q(r.enunciado)}, ${q(r.nivel_dificultad)}, ${q(r.lenguaje)}, ${q(r.funcion_objetivo)}, ${q(r.contexto_rag)}, ${j(r.casos_prueba)}, ${j(r.patrones_prohibidos)});\n\n`;
}
writeFileSync(join(base, '03_seed_retos.sql'), sql);
console.log(`Generado 03_seed_retos.sql con ${retos.length} retos`);
