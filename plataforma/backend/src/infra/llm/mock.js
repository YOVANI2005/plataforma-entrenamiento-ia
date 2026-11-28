// C-07 · Proveedor simulado: respuestas pedagógicas deterministas, sin red ni clave. Nunca entrega código.
function pistaDelContexto(contexto, nivel) {
  const bloque = /Pistas escalonadas:(.*)$/s.exec(contexto || '');
  if (!bloque) return null;
  const pistas = [...bloque[1].matchAll(/\((\d)\)\s*([^]*?)(?=\s*\(\d\)|$)/g)];
  const hallada = pistas.find((p) => Number(p[1]) === nivel);
  return hallada ? hallada[2].trim() : null;
}
const erroresDelContexto = (contexto) => (/Errores frecuentes:\s*([^]*?)(?:\s*Pistas escalonadas:|$)/s.exec(contexto || '') || [])[1]?.trim() || null;

export function crearLlmMock() {
  return {
    nombre: 'mock',
    async completar({ meta = {} }) {
      switch (meta.tipo) {
        case 'Pista': {
          const base = pistaDelContexto(meta.contexto, meta.nivel) ||
            ['Empieza por entender qué recibe tu función y qué debe devolver.', 'Piensa en una estrategia paso a paso antes de escribir.', 'Revisa los casos borde: vacío, un solo elemento y valores repetidos.'][(meta.nivel || 1) - 1];
          return `Vamos paso a paso (pista ${meta.nivel} de 3). ${base} Cuéntame qué resultado te da tu idea con un ejemplo pequeño.`;
        }
        case 'Refactor':
          return 'Revisemos tu código con estas preguntas: ¿cada variable tiene un nombre que explique su propósito? ¿Hay partes repetidas que podrían ser una sola idea? ¿Tu función hace una sola cosa? ¿Puedes explicar en una frase por qué el ciclo que usas es el adecuado? Prueba a mejorar una cosa a la vez y vuelve a ejecutar tus pruebas.';
        case 'Evaluacion': {
          if (meta.pasadas === meta.totales) return 'Muy buen trabajo: tu solución pasó todas las pruebas. Ahora el reto es mejorarla: ¿puedes explicar su complejidad y ver si hay una forma más clara de escribirla? Prueba la refactorización guiada.';
          const err = erroresDelContexto(meta.contexto);
          return `Tu solución pasó ${meta.pasadas} de ${meta.totales} pruebas. Hay casos que todavía no cubre. ${err ? `Revisa estos errores comunes: ${err} ` : ''}Prueba tu función a mano con los ejemplos del enunciado y con un caso límite, y compara lo que esperabas con lo que obtienes.`;
        }
        default:
          return `Buena pregunta. En lugar de darte una solución hecha, pensemos juntos: ¿qué problema quieres resolver exactamente y qué has intentado hasta ahora? ${meta.contexto ? 'Esto se relaciona con temas que trabajamos en los retos; revisa el que más se parezca y cuéntame qué parte no te queda clara.' : 'Cuéntame un ejemplo concreto de entrada y salida y vamos construyendo el razonamiento.'}`;
      }
    },
  };
}
