import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Aviso, Cargando } from '../componentes/Aviso.jsx';

// P-06 · CU-10
const ETIQUETAS = { Pista: 'Pista', Refactor: 'Refactorización', Libre: 'Modo libre', Evaluacion: 'Evaluación' };
export default function Historial() {
  const [tipo, setTipo] = useState('');
  const [pagina, setPagina] = useState(1);
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let vigente = true;
    setDatos(null); setError('');
    api('/interacciones', { consulta: { tipo, pagina, limite: 10 } }).then((d) => vigente && setDatos(d)).catch((e) => vigente && setError(e.message));
    return () => { vigente = false; };
  }, [tipo, pagina]);

  const paginas = datos ? Math.max(1, Math.ceil(datos.total / datos.limite)) : 1;
  return (
    <section className="estrecha-media">
      <h1>Historial de interacciones</h1>
      <label>Tipo <select value={tipo} onChange={(e) => { setPagina(1); setTipo(e.target.value); }}>
        <option value="">Todos</option>
        {Object.entries(ETIQUETAS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select></label>
      <Aviso>{error}</Aviso>
      {!datos && !error && <Cargando />}
      {datos && datos.datos.length === 0 && <p>Todavía no tienes interacciones registradas.</p>}
      {datos && datos.datos.map((i) => (
        <article key={i.id_interaccion} className="tarjeta">
          <p className="tenue">{ETIQUETAS[i.tipo]} · {i.fecha_interaccion}{i.id_reto ? ` · reto #${i.id_reto}` : ''}</p>
          <p><strong>Tú:</strong> {i.prompt_estudiante}</p>
          <p><strong>Tutor IA:</strong> {i.respuesta_ia}</p>
        </article>
      ))}
      {datos && paginas > 1 && (
        <div className="paginacion">
          <button disabled={pagina <= 1} onClick={() => setPagina(pagina - 1)}>Anterior</button>
          <span>Página {pagina} de {paginas}</span>
          <button disabled={pagina >= paginas} onClick={() => setPagina(pagina + 1)}>Siguiente</button>
        </div>
      )}
    </section>
  );
}
