// C-06 · Guarda pedagógica: la plataforma no entrega código plano aunque el modelo lo genere.
const MARCA = '[código omitido: esta plataforma te guía, no resuelve por ti]';
const NOTA = '\n\nIntenta escribir tú el código a partir de la pista y cuéntame qué obtienes.';

const FUERTE = /^\s*(function\s*\w*\s*\(|(const|let|var)\s+[\w$]+\s*=|for\s*\(|while\s*\(|do\s*\{|if\s*\(.*\)\s*\{|else\s*\{|class\s+\w+|import\s+.+from|export\s+(default|const|function)|return\b.*;)/;
const DEBIL = /^\s*([{}]+;?\s*$|(?=.*[=()[\]]).*[;{]\s*$)/;

export function aplicarGuarda(texto) {
  let filtrada = false;
  const lineas = String(texto).split('\n');
  const salida = [];
  let enBloque = false;
  let marcaDeBloque = false;
  const pendientes = []; // líneas "débiles" consecutivas aún sin decidir

  const vaciarPendientes = () => {
    if (pendientes.length >= 2) {
      if (salida[salida.length - 1] !== MARCA) salida.push(MARCA);
      filtrada = true;
    } else {
      salida.push(...pendientes);
    }
    pendientes.length = 0;
  };

  for (const linea of lineas) {
    if (/^\s*```/.test(linea)) {
      vaciarPendientes();
      enBloque = !enBloque;
      filtrada = true;
      marcaDeBloque = false;
      if (!marcaDeBloque && salida[salida.length - 1] !== MARCA) { salida.push(MARCA); marcaDeBloque = true; }
      continue;
    }
    if (enBloque) continue;
    if (FUERTE.test(linea)) {
      vaciarPendientes();
      if (salida[salida.length - 1] !== MARCA) salida.push(MARCA);
      filtrada = true;
    } else if (DEBIL.test(linea)) {
      pendientes.push(linea);
    } else {
      vaciarPendientes();
      salida.push(linea.replace(/`([^`]+)`/g, (m, c) => {
        if (/[;=]|=>|\+=/.test(c) || c.length > 40) { filtrada = true; return '[…]'; }
        return m;
      }));
    }
  }
  vaciarPendientes();
  const limpio = salida.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return { texto: filtrada ? limpio + NOTA : limpio, filtrada };
}
