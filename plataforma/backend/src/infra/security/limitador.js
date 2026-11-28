// RNF-01 / RNF-04 · Limitador de peticiones en memoria (ventana deslizante simple).
export function crearLimitador({ max, ventanaMs, reloj = () => Date.now() }) {
  const registros = new Map();
  return {
    // Devuelve { ok, reintentarEnSegundos }. Consume un cupo si ok.
    consumir(clave) {
      const ahora = reloj();
      const vigentes = (registros.get(clave) || []).filter((t) => ahora - t < ventanaMs);
      if (vigentes.length >= max) {
        registros.set(clave, vigentes);
        return { ok: false, reintentarEnSegundos: Math.ceil((ventanaMs - (ahora - vigentes[0])) / 1000) };
      }
      vigentes.push(ahora);
      registros.set(clave, vigentes);
      return { ok: true, reintentarEnSegundos: 0 };
    },
    reiniciar(clave) { registros.delete(clave); },
  };
}
