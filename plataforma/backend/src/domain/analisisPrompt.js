// C-06 · Evaluador de prompt (Prompt Engineering): puntúa de 0 a 5 qué tan bien formuló la consulta el estudiante.
const CRITERIOS = [
  { id: 'contexto', re: /(reto|funci[oó]n|problema|ejercicio|necesito|quiero|estoy (haciendo|intentando)|mi objetivo)/i,
    consejo: 'Cuenta el contexto: qué reto o problema estás resolviendo y qué quieres lograr.' },
  { id: 'intento', re: /(intent[eé]|prob[eé]|prob[oó]|mi c[oó]digo|lo que (hice|llevo)|hice un|uso un|us[eé]|[=;{}()]\s*\w)/i,
    consejo: 'Muestra lo que ya intentaste: tu idea, tu código o el paso en el que vas.' },
  { id: 'obstaculo', re: /(error|falla|no (entiendo|s[eé]|funciona|me sale|pasa)|resultado|devuelve|obtengo|esperaba)/i,
    consejo: 'Explica dónde te trabaste: qué error ves o qué resultado obtienes frente al esperado.' },
  { id: 'guia', re: /(pista|gu[ií]a|expl[ií]ca|por qu[eé]|c[oó]mo (puedo )?(pienso|razono|abordo|enfoco)|orient|qu[eé] (concepto|debo revisar))/i,
    consejo: 'Pide guía en vez de la solución: una pista, una explicación o qué concepto revisar.' },
];
const PIDE_SOLUCION = /(dame (el )?c[oó]digo|resu[eé]lvelo|resu[eé]lveme|soluci[oó]n completa|hazlo por m[ií]|escr[ií]beme (la|el))/i;

export function analizarPrompt(prompt) {
  const sugerencias = [];
  let puntaje = 0;
  for (const c of CRITERIOS) {
    if (c.re.test(prompt)) puntaje += 1;
    else sugerencias.push(c.consejo);
  }
  if (prompt.trim().length >= 40) puntaje += 1;
  else sugerencias.push('Sé más específico: una consulta de una sola línea suele ser muy ambigua.');
  if (PIDE_SOLUCION.test(prompt)) {
    puntaje = Math.max(0, puntaje - 2);
    sugerencias.unshift('Pedir la solución completa no te entrena: reformula la consulta como una duda concreta.');
  }
  return { puntaje, maximo: 5, sugerencias };
}
