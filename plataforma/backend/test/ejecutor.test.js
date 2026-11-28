import test from 'node:test';
import assert from 'node:assert/strict';
import { crearEjecutor } from '../src/infra/runner/ejecutor.js';
import { RETOS, SOLUCIONES } from './ayuda.js';

const ejecutor = crearEjecutor({ timeoutMs: 3000 });

for (const reto of RETOS) {
  test(`C-05 la solución de referencia de "${reto.titulo}" pasa todos los casos`, async () => {
    const r = await ejecutor.ejecutar({ codigo: SOLUCIONES[reto.funcion_objetivo], funcion: reto.funcion_objetivo, casos: reto.casos_prueba });
    assert.equal(r.ok, true, r.mensaje);
    assert.deepEqual(r.resultados.map((x) => x.pasa), reto.casos_prueba.map(() => true));
  });
}

test('C-05 una solución incorrecta falla algunos casos', async () => {
  const r = await ejecutor.ejecutar({ codigo: 'function invertirCadena(t){return t;}', funcion: 'invertirCadena', casos: RETOS[0].casos_prueba });
  assert.equal(r.ok, true);
  const pasan = r.resultados.filter((x) => x.pasa).length;
  assert.ok(pasan > 0 && pasan < RETOS[0].casos_prueba.length);
});

test('C-05 error de sintaxis, función ausente y ciclo infinito se informan sin colgar el servidor', async () => {
  const casos = [{ args: ['a'], esperado: 'a' }];
  assert.match((await ejecutor.ejecutar({ codigo: 'function (', funcion: 'f', casos })).mensaje, /no se pudo cargar/);
  assert.match((await ejecutor.ejecutar({ codigo: 'const x = 1;', funcion: 'f', casos })).mensaje, /No encontré una función/);
  const t0 = Date.now();
  const r = await ejecutor.ejecutar({ codigo: 'function f(){ while(true){} }', funcion: 'f', casos });
  assert.match(r.resultados[0].error, /Tiempo de ejecución excedido/);
  assert.ok(Date.now() - t0 < 4000);
});

test('RNF-07 el código del estudiante no accede a require, process, archivos ni eval', async () => {
  const casos = [{ args: [], esperado: 1 }];
  const intentos = [
    'function f(){ return require("fs").readdirSync("/"); }',
    'function f(){ return process.env; }',
    'function f(){ return this.constructor.constructor("return process")(); }',
    'function f(){ return eval("1+1"); }',
    'function f(){ return new Function("return 1")(); }',
    'function f(){ return fetch("http://example.com"); }',
  ];
  for (const codigo of intentos) {
    const r = await ejecutor.ejecutar({ codigo, funcion: 'f', casos });
    assert.equal(r.ok && r.resultados[0].pasa, false, codigo);
  }
});

test('RNF-07 un nombre de función malicioso en la configuración se rechaza', async () => {
  await assert.rejects(() => ejecutor.ejecutar({ codigo: '', funcion: 'f(); process.exit()', casos: [] }), /inválido/);
});
