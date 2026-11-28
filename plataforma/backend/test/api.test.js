import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { crearEntorno, SOLUCIONES, RETOS, configPrueba } from './ayuda.js';
import { crearLlmMock } from '../src/infra/llm/mock.js';

let e;
before(async () => { e = await crearEntorno(); });
after(async () => { await e.cerrar(); });

const idReto = (fn) => RETOS.findIndex((r) => r.funcion_objetivo === fn) + 1;

// ---------- CU-01 / CU-02 · EP-01, EP-02, EP-15
test('EP-15 salud responde ok con cabeceras de seguridad', async () => {
  const r = await e.pedir('GET', '/api/salud');
  assert.equal(r.status, 200);
  assert.deepEqual(r.cuerpo, { estado: 'ok' });
  assert.equal(r.cabeceras.get('x-content-type-options'), 'nosniff');
  assert.equal(r.cabeceras.get('x-frame-options'), 'DENY');
});

test('CU-01 registro exitoso devuelve usuario y token, sin exponer la contraseña', async () => {
  const r = await e.pedir('POST', '/api/auth/registro', { nombre_completo: 'Ana Pérez', correo: 'ana@uniajc.edu.co', password: 'Clave12345', consentimiento: true });
  assert.equal(r.status, 201);
  assert.ok(r.cuerpo.token);
  assert.equal(r.cuerpo.usuario.correo_inst, 'ana@uniajc.edu.co');
  assert.equal(JSON.stringify(r.cuerpo).includes('password'), false);
  const bd = await e.db.query('SELECT password_hash, consentimiento_datos FROM usuarios WHERE correo_inst = ?', ['ana@uniajc.edu.co']);
  assert.ok(bd[0].password_hash.startsWith('scrypt$'));
  assert.equal(bd[0].consentimiento_datos, 1);
});

test('CU-01 el registro valida consentimiento, dominio, clave y duplicados', async () => {
  const base = { nombre_completo: 'Luis Gómez', correo: 'luis@uniajc.edu.co', password: 'Clave12345', consentimiento: true };
  assert.equal((await e.pedir('POST', '/api/auth/registro', { ...base, consentimiento: false })).status, 400);
  assert.equal((await e.pedir('POST', '/api/auth/registro', { ...base, correo: 'luis@gmail.com' })).status, 400);
  assert.equal((await e.pedir('POST', '/api/auth/registro', { ...base, password: 'corta1' })).status, 400);
  assert.equal((await e.pedir('POST', '/api/auth/registro', { ...base, password: 'soloLetrasAqui' })).status, 400);
  assert.equal((await e.pedir('POST', '/api/auth/registro', {})).status, 400);
  assert.equal((await e.pedir('POST', '/api/auth/registro', base)).status, 201);
  const dup = await e.pedir('POST', '/api/auth/registro', { ...base, correo: 'LUIS@uniajc.edu.co' });
  assert.equal(dup.status, 409);
  assert.equal(dup.cuerpo.error.codigo, 'CONFLICTO');
});

test('CU-02 inicio de sesión correcto e incorrecto con mensaje genérico', async () => {
  const bien = await e.pedir('POST', '/api/auth/login', { correo: 'ana@uniajc.edu.co', password: 'Clave12345' });
  assert.equal(bien.status, 200);
  assert.ok(bien.cuerpo.token);
  const mal = await e.pedir('POST', '/api/auth/login', { correo: 'ana@uniajc.edu.co', password: 'incorrecta1' });
  const noExiste = await e.pedir('POST', '/api/auth/login', { correo: 'nadie@uniajc.edu.co', password: 'incorrecta1' });
  assert.equal(mal.status, 401);
  assert.equal(noExiste.status, 401);
  assert.equal(mal.cuerpo.error.mensaje, noExiste.cuerpo.error.mensaje);
  const u = await e.db.query('SELECT ultimo_acceso FROM usuarios WHERE correo_inst = ?', ['ana@uniajc.edu.co']);
  assert.ok(u[0].ultimo_acceso);
});

test('RNF-01 el login se bloquea tras 5 intentos fallidos (429)', async () => {
  let ultimo;
  for (let i = 0; i < 6; i++) ultimo = await e.pedir('POST', '/api/auth/login', { correo: 'bloqueo@uniajc.edu.co', password: 'incorrecta1' });
  assert.equal(ultimo.status, 429);
  assert.ok(ultimo.cuerpo.error.detalles.reintentarEnSegundos > 0);
});

test('las rutas protegidas exigen token válido', async () => {
  assert.equal((await e.pedir('GET', '/api/retos')).status, 401);
  assert.equal((await e.pedir('GET', '/api/retos', undefined, 'token.falso.aqui')).status, 401);
  assert.equal((await e.pedir('GET', '/api/ruta-inexistente')).status, 404);
  assert.equal((await e.pedir('DELETE', '/api/retos')).status, 405);
});

// ---------- CU-03 / CU-04 · EP-06, EP-07
test('CU-03 catálogo: lista, filtra por nivel y busca por texto', async () => {
  const { token } = await e.registrar();
  const todos = await e.pedir('GET', '/api/retos', undefined, token);
  assert.equal(todos.status, 200);
  assert.equal(todos.cuerpo.total, RETOS.length);
  const faciles = await e.pedir('GET', `/api/retos?nivel=${encodeURIComponent('Fácil')}`, undefined, token);
  assert.equal(faciles.cuerpo.total, RETOS.filter((r) => r.nivel_dificultad === 'Fácil').length);
  const buscar = await e.pedir('GET', '/api/retos?q=binaria', undefined, token);
  assert.equal(buscar.cuerpo.total, 1);
  assert.equal((await e.pedir('GET', '/api/retos?nivel=Imposible', undefined, token)).status, 400);
  const pag = await e.pedir('GET', '/api/retos?limite=2&pagina=2', undefined, token);
  assert.equal(pag.cuerpo.datos.length, 2);
  assert.equal(JSON.stringify(todos.cuerpo).includes('casos_prueba'), false);
});

test('CU-04 detalle de reto muestra ejemplos pero oculta los casos de prueba restantes y el contexto RAG', async () => {
  const { token } = await e.registrar();
  const r = await e.pedir('GET', '/api/retos/1', undefined, token);
  assert.equal(r.status, 200);
  assert.equal(r.cuerpo.ejemplos.length, 2);
  assert.equal(r.cuerpo.pruebas_totales, RETOS[0].casos_prueba.length);
  assert.equal(JSON.stringify(r.cuerpo).includes('Pistas escalonadas'), false);
  assert.equal((await e.pedir('GET', '/api/retos/9999', undefined, token)).status, 404);
  assert.equal((await e.pedir('GET', '/api/retos/abc', undefined, token)).status, 400);
});

// ---------- CU-05 · EP-08
test('CU-05 la pista escala de nivel 1 a 3, queda registrada y analiza el prompt', async () => {
  const { token } = await e.registrar();
  const p = 'Estoy haciendo el reto de invertir cadenas. Intenté un ciclo pero me devuelve vacío; ¿me das una pista?';
  const r1 = await e.pedir('POST', '/api/retos/1/pista', { prompt: p }, token);
  assert.equal(r1.status, 200);
  assert.equal(r1.cuerpo.nivel_pista, 1);
  assert.match(r1.cuerpo.respuesta, /pista 1 de 3/);
  assert.equal(r1.cuerpo.filtrada, false);
  assert.ok(r1.cuerpo.analisis_prompt.puntaje >= 4);
  assert.equal((await e.pedir('POST', '/api/retos/1/pista', { prompt: p }, token)).cuerpo.nivel_pista, 2);
  assert.equal((await e.pedir('POST', '/api/retos/1/pista', { prompt: p }, token)).cuerpo.nivel_pista, 3);
  assert.equal((await e.pedir('POST', '/api/retos/1/pista', { prompt: p }, token)).cuerpo.nivel_pista, 3);
  const h = await e.pedir('GET', '/api/interacciones?reto=1&tipo=Pista', undefined, token);
  assert.equal(h.cuerpo.total, 4);
});

test('CU-05 validaciones: prompt corto, reto inexistente', async () => {
  const { token } = await e.registrar();
  assert.equal((await e.pedir('POST', '/api/retos/1/pista', { prompt: 'a' }, token)).status, 400);
  assert.equal((await e.pedir('POST', '/api/retos/1/pista', {}, token)).status, 400);
  assert.equal((await e.pedir('POST', '/api/retos/999/pista', { prompt: 'una duda válida' }, token)).status, 404);
});

test('RNF-02/CU-05 la guarda pedagógica bloquea código aunque el modelo lo devuelva', async () => {
  const llmMalo = { nombre: 'malo', async completar() { return 'Claro, aquí está:\n```js\nfunction invertirCadena(t){ let r=""; for (let i=t.length-1;i>=0;i--) r+=t[i]; return r; }\n```'; } };
  const ent = await crearEntorno({ llm: llmMalo });
  const { token } = await ent.registrar();
  const r = await ent.pedir('POST', '/api/retos/1/pista', { prompt: 'dame el código completo por favor' }, token);
  assert.equal(r.status, 200);
  assert.equal(r.cuerpo.filtrada, true);
  assert.doesNotMatch(r.cuerpo.respuesta, /function invertirCadena/);
  const bd = await ent.db.query('SELECT respuesta_ia, filtrada FROM interacciones_ia');
  assert.equal(bd[0].filtrada, 1);
  assert.doesNotMatch(bd[0].respuesta_ia, /function invertirCadena/);
  await ent.cerrar();
});

test('RNF-04 si la IA no responde, la pista devuelve 503 y no deja registros a medias', async () => {
  const ent = await crearEntorno({ llm: { nombre: 'caido', async completar() { throw new Error('sin red'); } } });
  const { token } = await ent.registrar();
  const r = await ent.pedir('POST', '/api/retos/1/pista', { prompt: 'necesito una pista por favor' }, token);
  assert.equal(r.status, 503);
  assert.equal(r.cuerpo.error.codigo, 'IA_NO_DISPONIBLE');
  assert.equal((await ent.db.query('SELECT COUNT(*) AS n FROM interacciones_ia'))[0].n, 0);
  await ent.cerrar();
});

test('RNF-03 el tutor limita las consultas por estudiante (429)', async () => {
  const ent = await crearEntorno({ config: configPrueba() });
  const { token } = await ent.registrar();
  let ultimo;
  for (let i = 0; i < 21; i++) ultimo = await ent.pedir('POST', '/api/libre/mensajes', { mensaje: 'explícame qué es una función' }, token);
  assert.equal(ultimo.status, 429);
  await ent.cerrar();
});

// ---------- CU-06 / CU-07 · EP-09, EP-14
test('CU-06/07 una solución correcta queda Aprobada con puntaje 5 y evaluación guardada', async () => {
  const { token } = await e.registrar();
  const r = await e.pedir('POST', '/api/retos/1/intentos', { codigo: SOLUCIONES.invertirCadena }, token);
  assert.equal(r.status, 201);
  assert.equal(r.cuerpo.estado, 'Aprobado');
  assert.equal(r.cuerpo.puntaje, 5);
  assert.equal(r.cuerpo.pruebas_pasadas, r.cuerpo.pruebas_totales);
  assert.match(r.cuerpo.retroalimentacion.texto, /todas las pruebas/);
  const det = await e.pedir('GET', `/api/intentos/${r.cuerpo.id_intento}`, undefined, token);
  assert.equal(det.status, 200);
  assert.equal(det.cuerpo.estado, 'Aprobado');
  assert.equal(det.cuerpo.puntaje, 5);
  assert.equal(det.cuerpo.codigo_enviado, SOLUCIONES.invertirCadena);
});

test('CU-07 una solución parcial recibe puntaje proporcional y solo ve el detalle de los casos de ejemplo', async () => {
  const { token } = await e.registrar();
  const r = await e.pedir('POST', '/api/retos/1/intentos', { codigo: 'function invertirCadena(t){return t;}' }, token);
  assert.equal(r.cuerpo.estado, 'Rechazado');
  assert.ok(r.cuerpo.puntaje > 0 && r.cuerpo.puntaje < 5);
  assert.equal(r.cuerpo.puntaje, Math.round((5 * r.cuerpo.pruebas_pasadas / r.cuerpo.pruebas_totales) * 100) / 100);
  assert.ok('esperado' in r.cuerpo.casos[0]);
  assert.equal('esperado' in r.cuerpo.casos[3], false);
});

test('CU-06 el reto que prohíbe un recurso rechaza la solución que lo usa', async () => {
  const { token } = await e.registrar();
  const r = await e.pedir('POST', '/api/retos/1/intentos', { codigo: 'function invertirCadena(t){return t.split("").reverse().join("");}' }, token);
  assert.equal(r.cuerpo.estado, 'Rechazado');
  assert.equal(r.cuerpo.pruebas_pasadas, 0);
  assert.match(r.cuerpo.mensaje, /no permite/);
});

test('CU-06 código con error de sintaxis o ciclo infinito se rechaza con mensaje claro', async () => {
  const { token } = await e.registrar();
  const a = await e.pedir('POST', '/api/retos/1/intentos', { codigo: 'function invertirCadena( {' }, token);
  assert.equal(a.cuerpo.estado, 'Rechazado');
  assert.match(a.cuerpo.mensaje, /no se pudo cargar/);
  const b = await e.pedir('POST', '/api/retos/1/intentos', { codigo: 'function invertirCadena(t){ for(;;){} }' }, token);
  assert.equal(b.cuerpo.estado, 'Rechazado');
});

test('CU-06 validaciones: código vacío, demasiado grande o lenguaje distinto', async () => {
  const { token } = await e.registrar();
  assert.equal((await e.pedir('POST', '/api/retos/1/intentos', { codigo: '   ' }, token)).status, 400);
  assert.equal((await e.pedir('POST', '/api/retos/1/intentos', { codigo: 'x'.repeat(10001) }, token)).status, 400);
  assert.equal((await e.pedir('POST', '/api/retos/1/intentos', { codigo: 'x', lenguaje: 'Python' }, token)).status, 400);
  assert.equal((await e.pedir('POST', '/api/retos/999/intentos', { codigo: 'x' }, token)).status, 404);
});

test('RNF-04 si la IA falla, el intento igual se evalúa y guarda con retroalimentación de respaldo', async () => {
  const ent = await crearEntorno({ llm: { nombre: 'caido', async completar() { throw new Error('sin red'); } } });
  const { token } = await ent.registrar();
  const r = await ent.pedir('POST', '/api/retos/1/intentos', { codigo: SOLUCIONES.invertirCadena }, token);
  assert.equal(r.status, 201);
  assert.equal(r.cuerpo.estado, 'Aprobado');
  assert.match(r.cuerpo.retroalimentacion.texto, /no está disponible/);
  assert.equal((await ent.db.query("SELECT proveedor FROM interacciones_ia WHERE tipo = 'Evaluacion'"))[0].proveedor, 'respaldo');
  await ent.cerrar();
});

test('RNF-08 el intento, su evaluación y la interacción se guardan juntos (transacción)', async () => {
  const { token, usuario } = await e.registrar();
  const antes = (await e.db.query('SELECT COUNT(*) AS n FROM interacciones_ia WHERE id_usuario = ?', [usuario.id_usuario]))[0].n;
  await e.pedir('POST', '/api/retos/2/intentos', { codigo: SOLUCIONES.busquedaBinaria }, token);
  const i = await e.db.query('SELECT * FROM intentos_solucion WHERE id_usuario = ?', [usuario.id_usuario]);
  const ev = await e.db.query('SELECT * FROM evaluaciones_progreso WHERE id_intento = ?', [i[0].id_intento]);
  const despues = (await e.db.query('SELECT COUNT(*) AS n FROM interacciones_ia WHERE id_usuario = ?', [usuario.id_usuario]))[0].n;
  assert.equal(i.length, 1);
  assert.equal(ev.length, 1);
  assert.equal(despues, antes + 1);
});

test('CU-07 todas las soluciones de referencia se aprueban por la API', async () => {
  const { token } = await e.registrar();
  for (const r of RETOS) {
    const res = await e.pedir('POST', `/api/retos/${idReto(r.funcion_objetivo)}/intentos`, { codigo: SOLUCIONES[r.funcion_objetivo] }, token);
    assert.equal(res.cuerpo.estado, 'Aprobado', r.titulo);
  }
});

test('un estudiante no puede ver los intentos de otro', async () => {
  const a = await e.registrar();
  const b = await e.registrar();
  const r = await e.pedir('POST', '/api/retos/1/intentos', { codigo: SOLUCIONES.invertirCadena }, a.token);
  assert.equal((await e.pedir('GET', `/api/intentos/${r.cuerpo.id_intento}`, undefined, b.token)).status, 404);
  assert.equal((await e.pedir('GET', `/api/intentos/${r.cuerpo.id_intento}`, undefined, a.token)).status, 200);
});

// ---------- CU-08 · EP-10
test('CU-08 refactorización guiada devuelve preguntas, no código, y se registra', async () => {
  const { token } = await e.registrar();
  const r = await e.pedir('POST', '/api/retos/1/refactor', { codigo: SOLUCIONES.invertirCadena }, token);
  assert.equal(r.status, 200);
  assert.equal(r.cuerpo.filtrada, false);
  assert.match(r.cuerpo.respuesta, /nombre/);
  assert.equal((await e.pedir('POST', '/api/retos/1/refactor', {}, token)).status, 400);
  assert.equal((await e.pedir('GET', '/api/interacciones?tipo=Refactor', undefined, token)).cuerpo.total, 1);
});

// ---------- CU-09 · EP-11
test('CU-09 el modo libre funciona sin reto, usa RAG por palabras clave y guarda id_reto NULL', async () => {
  const { token } = await e.registrar();
  const r = await e.pedir('POST', '/api/libre/mensajes', { mensaje: 'Quiero entender la búsqueda binaria con arreglos ordenados' }, token);
  assert.equal(r.status, 200);
  assert.ok(r.cuerpo.contexto_usado.includes('Búsqueda binaria'));
  const bd = await e.db.query("SELECT id_reto, tipo FROM interacciones_ia WHERE tipo = 'Libre'");
  assert.ok(bd.length >= 1);
  assert.ok(bd.every((x) => x.id_reto === null));
  assert.equal((await e.pedir('POST', '/api/libre/mensajes', { mensaje: '' }, token)).status, 400);
});

test('CU-09 el modo libre mantiene el hilo de la conversación', async () => {
  let recibidos;
  const espia = { nombre: 'espia', async completar({ mensajes }) { recibidos = mensajes; return 'Respuesta de prueba sin código.'; } };
  const ent = await crearEntorno({ llm: espia });
  const { token } = await ent.registrar();
  await ent.pedir('POST', '/api/libre/mensajes', { mensaje: 'primera pregunta sobre funciones' }, token);
  await ent.pedir('POST', '/api/libre/mensajes', { mensaje: 'segunda pregunta sobre ciclos' }, token);
  assert.ok(recibidos.length >= 3);
  assert.match(recibidos[0].content, /primera pregunta/);
  await ent.cerrar();
});

// ---------- CU-10 / CU-11 · EP-12, EP-13
test('CU-10 historial: filtros, paginación y aislamiento entre estudiantes', async () => {
  const a = await e.registrar();
  const b = await e.registrar();
  for (let i = 0; i < 3; i++) await e.pedir('POST', '/api/libre/mensajes', { mensaje: `pregunta número ${i} sobre algoritmos` }, a.token);
  const ha = await e.pedir('GET', '/api/interacciones?limite=2', undefined, a.token);
  assert.equal(ha.cuerpo.total, 3);
  assert.equal(ha.cuerpo.datos.length, 2);
  assert.equal((await e.pedir('GET', '/api/interacciones', undefined, b.token)).cuerpo.total, 0);
  assert.equal((await e.pedir('GET', '/api/interacciones?tipo=Otro', undefined, a.token)).status, 400);
});

test('CU-11 progreso: resumen por reto con mejor puntaje, aprobados y promedio', async () => {
  const { token } = await e.registrar();
  await e.pedir('POST', '/api/retos/1/intentos', { codigo: 'function invertirCadena(t){return t;}' }, token);
  await e.pedir('POST', '/api/retos/1/intentos', { codigo: SOLUCIONES.invertirCadena }, token);
  await e.pedir('POST', '/api/retos/3/intentos', { codigo: 'function esPalindromo(t){return false;}' }, token);
  const r = await e.pedir('GET', '/api/progreso', undefined, token);
  assert.equal(r.status, 200);
  const { resumen, retos, ultimos_intentos } = r.cuerpo;
  assert.equal(resumen.retos_intentados, 2);
  assert.equal(resumen.retos_aprobados, 1);
  assert.equal(resumen.total_intentos, 3);
  assert.equal(retos.find((x) => x.id_reto === 1).mejor_puntaje, 5);
  assert.equal(retos.find((x) => x.id_reto === 1).intentos, 2);
  assert.ok(resumen.puntaje_promedio > 0 && resumen.puntaje_promedio < 5);
  assert.equal(ultimos_intentos.length, 3);
  assert.equal(resumen.total_interacciones, 3);
});

// ---------- CU-12 · EP-03, EP-04, EP-05
test('CU-12 perfil: consultar, actualizar nombre y cambiar contraseña', async () => {
  const { token, correo } = await e.registrar();
  const p = await e.pedir('GET', '/api/usuarios/me', undefined, token);
  assert.equal(p.cuerpo.correo_inst, correo);
  assert.equal((await e.pedir('PATCH', '/api/usuarios/me', { nombre_completo: 'Nombre Nuevo' }, token)).cuerpo.nombre_completo, 'Nombre Nuevo');
  assert.equal((await e.pedir('PATCH', '/api/usuarios/me', { nombre_completo: 'x' }, token)).status, 400);
  assert.equal((await e.pedir('PATCH', '/api/usuarios/me/password', { password_actual: 'mala12345', password_nueva: 'Nueva12345' }, token)).status, 401);
  assert.equal((await e.pedir('PATCH', '/api/usuarios/me/password', { password_actual: 'Clave12345', password_nueva: 'corta' }, token)).status, 400);
  assert.equal((await e.pedir('PATCH', '/api/usuarios/me/password', { password_actual: 'Clave12345', password_nueva: 'Nueva12345' }, token)).status, 200);
  assert.equal((await e.pedir('POST', '/api/auth/login', { correo, password: 'Clave12345' })).status, 401);
  assert.equal((await e.pedir('POST', '/api/auth/login', { correo, password: 'Nueva12345' })).status, 200);
});

// ---------- Robustez HTTP
test('el servidor rechaza JSON mal formado y cuerpos enormes sin caerse', async () => {
  const mal = await fetch(`${e.base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{no es json' });
  assert.equal(mal.status, 400);
  assert.equal((await mal.json()).error.codigo, 'JSON_INVALIDO');
  const grande = await fetch(`${e.base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ x: 'a'.repeat(70000) }) });
  assert.equal(grande.status, 413);
  assert.equal((await e.pedir('GET', '/api/salud')).status, 200);
});

test('SQL injection en el campo de búsqueda no altera la consulta', async () => {
  const { token } = await e.registrar();
  const r = await e.pedir('GET', `/api/retos?q=${encodeURIComponent("' OR 1=1; DROP TABLE retos; --")}`, undefined, token);
  assert.equal(r.status, 200);
  assert.equal(r.cuerpo.total, 0);
  assert.equal((await e.db.query('SELECT COUNT(*) AS n FROM retos'))[0].n, RETOS.length);
});
