// C-01 · Cliente de la API REST. Toda llamada es asíncrona y no bloquea la interfaz.
const BASE = import.meta.env?.VITE_API_URL ?? '';
const CLAVE = 'tdg_sesion';

export function leerSesion() {
  try { return JSON.parse(sessionStorage.getItem(CLAVE)) || null; } catch { return null; }
}
export function guardarSesion(s) {
  try { s ? sessionStorage.setItem(CLAVE, JSON.stringify(s)) : sessionStorage.removeItem(CLAVE); } catch { /* sin almacenamiento */ }
}

export class ErrorApi extends Error {
  constructor(status, codigo, mensaje, detalles) { super(mensaje); this.status = status; this.codigo = codigo; this.detalles = detalles; }
}

export async function api(ruta, { metodo = 'GET', cuerpo, consulta } = {}) {
  const sesion = leerSesion();
  const qs = consulta ? `?${new URLSearchParams(Object.entries(consulta).filter(([, v]) => v !== '' && v != null))}` : '';
  let res;
  try {
    res = await fetch(`${BASE}/api${ruta}${qs}`, {
      method: metodo,
      headers: { 'Content-Type': 'application/json', ...(sesion?.token ? { Authorization: `Bearer ${sesion.token}` } : {}) },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    });
  } catch {
    throw new ErrorApi(0, 'SIN_CONEXION', 'No se pudo conectar con el servidor. Revisa tu conexión.');
  }
  let datos = null;
  try { datos = await res.json(); } catch { /* respuesta sin cuerpo */ }
  if (!res.ok) {
    const e = datos?.error;
    if (res.status === 401 && sesion) { guardarSesion(null); window.dispatchEvent(new Event('sesion-expirada')); }
    throw new ErrorApi(res.status, e?.codigo || 'ERROR', e?.mensaje || 'Ocurrió un error inesperado', e?.detalles);
  }
  return datos;
}
