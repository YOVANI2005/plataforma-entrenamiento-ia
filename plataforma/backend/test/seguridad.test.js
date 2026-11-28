import test from 'node:test';
import assert from 'node:assert/strict';
import { cifrarClave, verificarClave } from '../src/infra/security/clave.js';
import { firmarToken, verificarToken } from '../src/infra/security/jwt.js';
import { crearLimitador } from '../src/infra/security/limitador.js';

const SECRETO = 'x'.repeat(40);

test('RNF-01 la contraseña se cifra con sal distinta y se verifica', async () => {
  const a = await cifrarClave('Clave12345');
  const b = await cifrarClave('Clave12345');
  assert.notEqual(a, b);
  assert.ok(a.startsWith('scrypt$'));
  assert.equal(await verificarClave('Clave12345', a), true);
  assert.equal(await verificarClave('otra', a), false);
  assert.equal(await verificarClave('x', 'basura'), false);
});

test('RNF-01 el token JWT firma, expira y detecta manipulación', () => {
  const t0 = 1_700_000_000_000;
  const token = firmarToken({ sub: 7 }, SECRETO, 60, t0);
  assert.equal(verificarToken(token, SECRETO, t0 + 1000).sub, 7);
  assert.throws(() => verificarToken(token, SECRETO, t0 + 61_000), /expir/);
  assert.throws(() => verificarToken(token, 'otro-secreto'.repeat(4), t0), /inválido/);
  const [h, c, f] = token.split('.');
  const falso = Buffer.from(JSON.stringify({ sub: 99, iat: 1, exp: 9_999_999_999 })).toString('base64url');
  assert.throws(() => verificarToken(`${h}.${falso}.${f}`, SECRETO, t0), /inválido/);
  assert.throws(() => verificarToken('abc', SECRETO, t0), /inválido/);
  const sinAlg = Buffer.from(JSON.stringify({ alg: 'none' })).toString('base64url');
  assert.throws(() => verificarToken(`${sinAlg}.${c}.${f}`, SECRETO, t0), /inválido/);
});

test('el limitador bloquea al superar el cupo y se libera con el tiempo', () => {
  let ahora = 0;
  const l = crearLimitador({ max: 2, ventanaMs: 1000, reloj: () => ahora });
  assert.equal(l.consumir('a').ok, true);
  assert.equal(l.consumir('a').ok, true);
  const tercero = l.consumir('a');
  assert.equal(tercero.ok, false);
  assert.ok(tercero.reintentarEnSegundos >= 1);
  assert.equal(l.consumir('b').ok, true);
  ahora = 1500;
  assert.equal(l.consumir('a').ok, true);
});
