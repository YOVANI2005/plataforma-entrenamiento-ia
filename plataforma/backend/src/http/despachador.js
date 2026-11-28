// C-02 · Despachador HTTP independiente del framework: enruta, autentica, valida y traduce errores.
// Express (server.js) y el servidor de pruebas (servidorHttp.js) lo usan igual.
import { AppError, noAutenticado } from './errores.js';

const SEGURIDAD = {
  'Content-Type': 'application/json; charset=utf-8',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'no-store',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
};

export function crearDespachador({ rutas, autenticar, corsOrigen, log = console.error }) {
  const compiladas = rutas.map((r) => ({ ...r, regex: new RegExp(`^${r.ruta.replace(/:(\w+)/g, '(?<$1>[^/]+)')}/?$`) }));
  const cors = {
    'Access-Control-Allow-Origin': corsOrigen,
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
    Vary: 'Origin',
  };
  const cabeceras = { ...SEGURIDAD, ...cors };
  const error = (status, codigo, mensaje, detalles) => ({ status, cabeceras, cuerpo: { error: { codigo, mensaje, ...(detalles ? { detalles } : {}) } } });

  return async function manejar({ metodo, ruta, query = {}, cuerpo, cabecerasEntrada = {}, ip = '' }) {
    try {
      if (metodo === 'OPTIONS') return { status: 204, cabeceras, cuerpo: null };
      const coincidencias = compiladas.map((r) => ({ r, m: r.regex.exec(ruta) })).filter((x) => x.m);
      if (!coincidencias.length) return error(404, 'NO_ENCONTRADO', 'La ruta no existe');
      const hallada = coincidencias.find((x) => x.r.metodo === metodo);
      if (!hallada) return error(405, 'METODO_NO_PERMITIDO', 'Método no permitido');
      const { r, m } = hallada;

      let usuario = null;
      if (!r.publica) {
        const auth = cabecerasEntrada.authorization || '';
        if (!/^Bearer\s+\S+$/.test(auth)) throw noAutenticado();
        usuario = await autenticar(auth.replace(/^Bearer\s+/, ''));
      }
      const salida = await r.manejar({ params: { ...m.groups }, query, cuerpo: cuerpo && typeof cuerpo === 'object' ? cuerpo : {}, usuario, ip });
      return { status: salida.status || 200, cabeceras, cuerpo: salida.cuerpo };
    } catch (e) {
      if (e instanceof AppError) return error(e.status, e.codigo, e.message, e.detalles);
      log('[ERROR NO CONTROLADO]', e);
      return error(500, 'ERROR_INTERNO', 'Ocurrió un error inesperado. Intenta de nuevo.');
    }
  };
}
