// C-05 · Ejecutor de pruebas: lanza el trabajador en un proceso hijo con permisos mínimos y tiempo límite.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RUTA_TRABAJADOR = fileURLToPath(new URL('./trabajador.js', import.meta.url));
const NOMBRE_FUNCION = /^[A-Za-z_$][\w$]*$/;
const MAX_SALIDA = 200_000;

function banderasDePermisos() {
  const flags = process.allowedNodeEnvironmentFlags;
  // Sin --allow-* el proceso hijo no puede leer/escribir archivos, crear procesos ni hilos.
  if (flags.has('--permission')) return ['--permission', `--allow-fs-read=${RUTA_TRABAJADOR}`];
  if (flags.has('--experimental-permission')) return ['--experimental-permission', `--allow-fs-read=${RUTA_TRABAJADOR}`];
  return [];
}

export function crearEjecutor({ timeoutMs = 3000 } = {}) {
  return {
    async ejecutar({ codigo, funcion, casos }) {
      if (!NOMBRE_FUNCION.test(funcion)) throw new Error('Nombre de función inválido en la configuración del reto');
      return new Promise((resolver) => {
        const hijo = spawn(process.execPath, [...banderasDePermisos(), '--max-old-space-size=64', RUTA_TRABAJADOR], {
          stdio: ['pipe', 'pipe', 'pipe'], env: {},
        });
        let salida = '';
        let cerrado = false;
        const terminar = (r) => { if (!cerrado) { cerrado = true; clearTimeout(reloj); resolver(r); } };
        const reloj = setTimeout(() => { hijo.kill('SIGKILL'); terminar({ ok: false, mensaje: 'Tu código tardó demasiado en ejecutarse y se detuvo (¿ciclo infinito?).' }); }, timeoutMs);
        hijo.stdout.on('data', (c) => { salida += c; if (salida.length > MAX_SALIDA) { hijo.kill('SIGKILL'); terminar({ ok: false, mensaje: 'Tu código generó demasiada salida.' }); } });
        hijo.on('error', () => terminar({ ok: false, mensaje: 'No se pudo ejecutar tu código en este momento.' }));
        hijo.on('close', () => {
          try { terminar(JSON.parse(salida)); }
          catch { terminar({ ok: false, mensaje: 'Tu código terminó de forma inesperada (¿demasiada memoria?).' }); }
        });
        hijo.stdin.on('error', () => {});
        hijo.stdin.end(JSON.stringify({ codigo, funcion, casos }));
      });
    },
  };
}
