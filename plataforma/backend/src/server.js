// Punto de entrada: Express recibe HTTP y delega todo en el despachador (C-02).
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { cargarConfig, validarConfig } from './config.js';
import { crearDbMysql } from './infra/db/mysqlAdapter.js';
import { crearLlm } from './infra/llm/index.js';
import { construirApp } from './app.js';

try { process.loadEnvFile(); } catch { /* sin .env: se usan variables del sistema */ }

const config = cargarConfig();
const errores = validarConfig(config);
if (errores.length) { console.error('Configuración inválida:\n- ' + errores.join('\n- ')); process.exit(1); }

const db = await crearDbMysql(config.db);
const { despachador } = construirApp({ db, llm: crearLlm(config.llm), config });

const app = express();
app.disable('x-powered-by');
app.use('/api', express.json({ limit: '64kb' }));
app.use('/api', async (req, res) => {
  const r = await despachador({
    metodo: req.method, ruta: `/api${req.path}`, query: req.query, cuerpo: req.body,
    cabecerasEntrada: req.headers, ip: req.ip,
  });
  res.status(r.status).set(r.cabeceras);
  if (r.cuerpo === null) res.end(); else res.json(r.cuerpo);
});
// JSON mal formado o cuerpo demasiado grande.
app.use('/api', (err, _req, res, _next) => {
  const grande = err.type === 'entity.too.large';
  res.status(grande ? 413 : 400).json({ error: { codigo: grande ? 'CUERPO_GRANDE' : 'JSON_INVALIDO', mensaje: grande ? 'La petición es demasiado grande' : 'El cuerpo no es un JSON válido' } });
});

// Si existe el build del frontend, se sirve desde el mismo servidor (despliegue simple).
const dist = fileURLToPath(new URL('../../frontend/dist', import.meta.url));
if (existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^\/(?!api).*/, (_req, res) => res.sendFile(`${dist}/index.html`));
}

const servidor = app.listen(config.puerto, () => console.log(`API lista en http://localhost:${config.puerto} (IA: ${config.llm.proveedor})`));
const apagar = () => servidor.close(async () => { await db.close(); process.exit(0); });
process.on('SIGINT', apagar);
process.on('SIGTERM', apagar);
