// RNF-01 · Token de sesión JWT (HS256) sin dependencias externas.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { noAutenticado } from '../../http/errores.js';

const b64 = (o) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');

export function firmarToken(carga, secreto, ttlSegundos, ahoraMs = Date.now()) {
  const iat = Math.floor(ahoraMs / 1000);
  const cuerpo = { ...carga, iat, exp: iat + ttlSegundos };
  const encabezado = b64({ alg: 'HS256', typ: 'JWT' });
  const datos = `${encabezado}.${b64(cuerpo)}`;
  const firma = createHmac('sha256', secreto).update(datos).digest('base64url');
  return `${datos}.${firma}`;
}

export function verificarToken(token, secreto, ahoraMs = Date.now()) {
  const partes = typeof token === 'string' ? token.split('.') : [];
  if (partes.length !== 3) throw noAutenticado('Token inválido');
  const [enc, cuerpoB64, firma] = partes;
  const esperada = createHmac('sha256', secreto).update(`${enc}.${cuerpoB64}`).digest();
  const recibida = Buffer.from(firma, 'base64url');
  if (recibida.length !== esperada.length || !timingSafeEqual(recibida, esperada)) throw noAutenticado('Token inválido');
  let cuerpo;
  try {
    if (JSON.parse(Buffer.from(enc, 'base64url').toString()).alg !== 'HS256') throw new Error('alg');
    cuerpo = JSON.parse(Buffer.from(cuerpoB64, 'base64url').toString());
  } catch { throw noAutenticado('Token inválido'); }
  if (!cuerpo.exp || cuerpo.exp * 1000 <= ahoraMs) throw noAutenticado('Tu sesión expiró, inicia sesión de nuevo');
  return cuerpo;
}
