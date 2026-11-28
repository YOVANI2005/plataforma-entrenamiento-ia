import { validacion } from './errores.js';

export function texto(valor, campo, { min = 1, max = 1000 } = {}) {
  if (typeof valor !== 'string') throw validacion(`El campo "${campo}" es obligatorio`);
  const v = valor.trim();
  if (v.length < min) throw validacion(`El campo "${campo}" debe tener al menos ${min} carácter(es)`);
  if (v.length > max) throw validacion(`El campo "${campo}" no puede superar ${max} caracteres`);
  return v;
}

// Para código fuente no se recorta el contenido, solo se valida el tamaño.
export function codigo(valor, campo, max) {
  if (typeof valor !== 'string' || valor.trim().length === 0) throw validacion(`El campo "${campo}" es obligatorio`);
  if (valor.length > max) throw validacion(`El código no puede superar ${max} caracteres`);
  return valor;
}

export function entero(valor, campo, { min = 1, max = Number.MAX_SAFE_INTEGER } = {}) {
  const n = typeof valor === 'string' && /^\d+$/.test(valor) ? Number(valor) : valor;
  if (!Number.isInteger(n) || n < min || n > max) throw validacion(`El parámetro "${campo}" no es válido`);
  return n;
}

export function correo(valor, dominio) {
  const c = texto(valor, 'correo', { min: 6, max: 100 }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c)) throw validacion('El correo no tiene un formato válido');
  if (dominio && !c.endsWith(`@${dominio}`)) throw validacion(`Debes usar tu correo institucional @${dominio}`);
  return c;
}

export function clave(valor) {
  if (typeof valor !== 'string' || valor.length < 8 || valor.length > 100) throw validacion('La contraseña debe tener entre 8 y 100 caracteres');
  if (!/[A-Za-z]/.test(valor) || !/\d/.test(valor)) throw validacion('La contraseña debe combinar letras y números');
  return valor;
}
