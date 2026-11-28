// RNF-01 · Cifrado de contraseñas con scrypt (módulo nativo de Node.js, recomendado por OWASP).
import { scrypt, randomBytes, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);
const N = 16384, r = 8, p = 1, LONGITUD = 64;

export async function cifrarClave(claveTexto) {
  const sal = randomBytes(16);
  const hash = await scryptAsync(claveTexto, sal, LONGITUD, { N, r, p });
  return `scrypt$${N}$${r}$${p}$${sal.toString('base64')}$${hash.toString('base64')}`;
}

export async function verificarClave(claveTexto, almacenado) {
  const partes = String(almacenado).split('$');
  if (partes.length !== 6 || partes[0] !== 'scrypt') return false;
  const [, n, rr, pp, salB64, hashB64] = partes;
  const esperado = Buffer.from(hashB64, 'base64');
  const calculado = await scryptAsync(claveTexto, Buffer.from(salB64, 'base64'), esperado.length, { N: Number(n), r: Number(rr), p: Number(pp) });
  return timingSafeEqual(esperado, calculado);
}
