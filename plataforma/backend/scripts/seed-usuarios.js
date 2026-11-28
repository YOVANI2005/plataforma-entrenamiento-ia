// Crea usuarios de demostración con contraseña cifrada. Uso: npm run seed:usuarios
import { cargarConfig } from '../src/config.js';
import { crearDbMysql } from '../src/infra/db/mysqlAdapter.js';
import { cifrarClave } from '../src/infra/security/clave.js';
import { crearRepos } from '../src/infra/repos/index.js';

try { process.loadEnvFile(); } catch { /* sin .env */ }
const config = cargarConfig();
// La cuenta tdg_api no tiene permiso de borrado pero sí de INSERT en usuarios.
const db = await crearDbMysql(config.db);
const repos = crearRepos(db);
const demo = [
  ['Estudiante Demo Uno', `demo1@${config.dominioCorreo}`],
  ['Estudiante Demo Dos', `demo2@${config.dominioCorreo}`],
];
for (const [nombre, correo] of demo) {
  if (await repos.usuarios.porCorreo(correo)) { console.log(`Ya existe ${correo}`); continue; }
  await repos.usuarios.crear({ nombre_completo: nombre, correo_inst: correo, password_hash: await cifrarClave('Demo12345') });
  console.log(`Creado ${correo}  (clave: Demo12345, solo para demostración)`);
}
await db.close();
