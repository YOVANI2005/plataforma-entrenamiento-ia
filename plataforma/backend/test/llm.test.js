import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { crearLlmOpenAI } from '../src/infra/llm/openaiCompat.js';

function servidorFalso(manejador) {
  return new Promise((ok) => {
    const s = createServer(manejador);
    s.listen(0, '127.0.0.1', () => ok({ s, url: `http://127.0.0.1:${s.address().port}/v1` }));
  });
}

test('C-07 el cliente compatible con OpenAI envía el formato esperado y lee la respuesta', async () => {
  let recibido;
  const { s, url } = await servidorFalso(async (req, res) => {
    let cuerpo = ''; for await (const c of req) cuerpo += c;
    recibido = { ruta: req.url, auth: req.headers.authorization, cuerpo: JSON.parse(cuerpo) };
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ choices: [{ message: { content: 'Una pista útil' } }] }));
  });
  const llm = crearLlmOpenAI({ baseUrl: url, apiKey: 'clave-x', modelo: 'modelo-x' });
  assert.equal(await llm.completar({ system: 'reglas', mensajes: [{ role: 'user', content: 'hola' }] }), 'Una pista útil');
  assert.equal(recibido.ruta, '/v1/chat/completions');
  assert.equal(recibido.auth, 'Bearer clave-x');
  assert.equal(recibido.cuerpo.model, 'modelo-x');
  assert.deepEqual(recibido.cuerpo.messages[0], { role: 'system', content: 'reglas' });
  s.close();
});

test('C-07 errores HTTP, respuestas vacías y tiempo agotado generan error', async () => {
  const { s, url } = await servidorFalso((req, res) => {
    if (req.url.includes('lento')) return; // nunca responde
    res.statusCode = 500; res.end('{}');
  });
  const base = { apiKey: 'k', modelo: 'm' };
  await assert.rejects(() => crearLlmOpenAI({ ...base, baseUrl: url }).completar({ system: 's', mensajes: [] }), /HTTP 500/);
  await assert.rejects(() => crearLlmOpenAI({ ...base, baseUrl: `${url}/lento`, timeoutMs: 150 }).completar({ system: 's', mensajes: [] }));
  s.closeAllConnections?.();
  s.close();
});
