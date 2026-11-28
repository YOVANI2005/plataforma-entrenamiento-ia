// Servidor mínimo con http nativo que usa el MISMO despachador que Express. Se usa en las pruebas de extremo a extremo.
import { createServer } from 'node:http';

export function crearServidorHttp(despachador, { limiteBytes = 65536 } = {}) {
  return createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const partes = [];
    let tam = 0;
    for await (const c of req) { tam += c.length; if (tam > limiteBytes) break; partes.push(c); }
    const enviar = (r) => { res.writeHead(r.status, r.cabeceras); res.end(r.cuerpo === null ? undefined : JSON.stringify(r.cuerpo)); };
    if (tam > limiteBytes) return enviar({ status: 413, cabeceras: { 'Content-Type': 'application/json' }, cuerpo: { error: { codigo: 'CUERPO_GRANDE', mensaje: 'La petición es demasiado grande' } } });
    let cuerpo;
    const crudo = Buffer.concat(partes).toString();
    if (crudo) {
      try { cuerpo = JSON.parse(crudo); }
      catch { return enviar({ status: 400, cabeceras: { 'Content-Type': 'application/json' }, cuerpo: { error: { codigo: 'JSON_INVALIDO', mensaje: 'El cuerpo no es un JSON válido' } } }); }
    }
    enviar(await despachador({ metodo: req.method, ruta: url.pathname, query: Object.fromEntries(url.searchParams), cuerpo, cabecerasEntrada: req.headers, ip: req.socket.remoteAddress || '' }));
  });
}
