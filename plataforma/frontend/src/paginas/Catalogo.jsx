import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Aviso, Cargando } from '../componentes/Aviso.jsx';

// P-03 · CU-03
export default function Catalogo() {
  const [filtros, setFiltros] = useState({ nivel: '', q: '' });
  const [pagina, setPagina] = useState(1);
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let vigente = true;
    setDatos(null); setError('');
    const t = setTimeout(() => {
      api('/retos', { consulta: { ...filtros, pagina, limite: 9 } })
        .then((d) => vigente && setDatos(d))
        .catch((e) => vigente && setError(e.message));
    }, 250);
    return () => { vigente = false; clearTimeout(t); };
  }, [filtros, pagina]);

  const paginas = datos ? Math.max(1, Math.ceil(datos.total / datos.limite)) : 1;
  return (
    <section>
      <h1>Retos de programación</h1>
      <div className="filtros">
        <label>Buscar <input type="search" value={filtros.q} onChange={(e) => { setPagina(1); setFiltros({ ...filtros, q: e.target.value }); }} placeholder="Ej.: cadenas" /></label>
        <label>Nivel
          <select value={filtros.nivel} onChange={(e) => { setPagina(1); setFiltros({ ...filtros, nivel: e.target.value }); }}>
            <option value="">Todos</option><option>Fácil</option><option>Medio</option><option>Difícil</option>
          </select>
        </label>
      </div>
      <Aviso>{error}</Aviso>
      {!datos && !error && <Cargando />}
      {datos && datos.datos.length === 0 && <p>No encontramos retos con esos filtros.</p>}
      {datos && (
        <ul className="rejilla">
          {datos.datos.map((r) => (
            <li key={r.id_reto} className="tarjeta">
              <span className={`nivel nivel-${r.nivel_dificultad === 'Fácil' ? 'facil' : r.nivel_dificultad === 'Medio' ? 'medio' : 'dificil'}`}>{r.nivel_dificultad}</span>
              <h2>{r.titulo}</h2>
              <p className="tenue">{r.lenguaje}</p>
              <a className="primario" href={`#/retos/${r.id_reto}`}>Resolver</a>
            </li>
          ))}
        </ul>
      )}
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
