// C-05 · Proceso hijo que ejecuta el código del estudiante en un contexto aislado (sin require, process ni fs).
// Lee por stdin {codigo, funcion, casos} y escribe por stdout un JSON con los resultados.
import vm from 'node:vm';

let entrada = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (c) => { entrada += c; });
process.stdin.on('end', () => {
  const salida = (o) => process.stdout.write(JSON.stringify(o));
  let datos;
  try { datos = JSON.parse(entrada); } catch { return salida({ ok: false, mensaje: 'Entrada inválida' }); }
  const { codigo, funcion, casos } = datos;
  const recortar = (t) => (t.length > 200 ? `${t.slice(0, 200)}…` : t);

  // Contexto sin prototipo: evita escapes por this.constructor.constructor; eval y new Function deshabilitados.
  const contexto = vm.createContext(Object.create(null), { codeGeneration: { strings: false, wasm: false } });
  try {
    vm.runInContext(codigo, contexto, { timeout: 1500, filename: 'solucion.js' });
  } catch (e) {
    return salida({ ok: false, mensaje: `Tu código no se pudo cargar: ${recortar(String(e && e.message))}` });
  }
  let tipo;
  try { tipo = vm.runInContext(`typeof ${funcion}`, contexto, { timeout: 500 }); } catch { tipo = 'undefined'; }
  if (tipo !== 'function') return salida({ ok: false, mensaje: `No encontré una función llamada ${funcion}. Revisa el nombre exacto.` });

  const resultados = [];
  let agotado = false;
  for (const caso of casos) {
    if (agotado) { resultados.push({ pasa: false, error: 'Omitido: un caso anterior excedió el tiempo' }); continue; }
    try {
      const valor = vm.runInContext(`${funcion}.apply(null, ${JSON.stringify(caso.args)})`, contexto, { timeout: 1000 });
      const obtenido = JSON.stringify(valor);
      resultados.push({ pasa: obtenido === JSON.stringify(caso.esperado), obtenido: recortar(String(obtenido)) });
    } catch (e) {
      const m = String(e && e.message);
      agotado = /timed out/i.test(m);
      resultados.push({ pasa: false, error: agotado ? 'Tiempo de ejecución excedido (¿ciclo infinito?)' : recortar(m) });
    }
  }
  salida({ ok: true, resultados });
});
