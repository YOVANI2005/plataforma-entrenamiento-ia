import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Aviso, Cargando } from '../componentes/Aviso.jsx';

// P-07 · CU-11
export default function Progreso() {
  const [datos, setDatos] = useState(null);
  const [detalle, setDetalle] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => { api('/progreso').then(setDatos).catch((e) => setError(e.message)); }, []);
  const verIntento = (id) => api(`/intentos/${id}`).then(setDetalle).catch((e) => setError(e.message));

  if (error && !datos) return <Aviso>{error}</Aviso>;
  if (!datos) return <Cargando />;
  const { resumen, retos, ultimos_intentos } = datos;
  return (
    <section>
      <h1>Mi progreso</h1>
      <Aviso>{error}</Aviso>
      <ul className="resumen">
        <li><strong>{resumen.retos_aprobados}</strong> retos aprobados</li>
        <li><strong>{resumen.retos_intentados}</strong> retos intentados</li>
        <li><strong>{resumen.total_intentos}</strong> intentos</li>
        <li><strong>{resumen.puntaje_promedio ?? '—'}</strong> puntaje promedio</li>
        <li><strong>{resumen.total_interacciones}</strong> consultas al tutor</li>
      </ul>
      <h2>Por reto</h2>
      {retos.length === 0 ? <p>Aún no has enviado soluciones. <a href="#/retos">Elige un reto</a>.</p> : (
        <table>
          <thead><tr><th>Reto</th><th>Intentos</th><th>Mejor puntaje</th><th>Estado</th></tr></thead>
          <tbody>{retos.map((r) => (
            <tr key={r.id_reto}><td><a href={`#/retos/${r.id_reto}`}>{r.titulo}</a></td><td>{r.intentos}</td><td>{r.mejor_puntaje ?? '—'}</td><td>{r.aprobado ? 'Aprobado' : 'En progreso'}</td></tr>
          ))}</tbody>
        </table>
      )}
      <h2>Últimos intentos</h2>
      <ul>{ultimos_intentos.map((i) => (
        <li key={i.id_intento}>{i.titulo} · {i.estado} ({i.pruebas_pasadas}/{i.pruebas_totales}) <button className="enlace-boton" onClick={() => verIntento(i.id_intento)}>Ver detalle</button></li>
      ))}</ul>
      {detalle && (
        <div className="tarjeta" aria-live="polite">
          <h3>{detalle.titulo_reto} · {detalle.estado} · {detalle.puntaje} / 5</h3>
          <pre className="codigo">{detalle.codigo_enviado}</pre>
          {detalle.retroalimentacion && <p><strong>Retroalimentación:</strong> {detalle.retroalimentacion}</p>}
          <button onClick={() => setDetalle(null)}>Cerrar</button>
        </div>
      )}
    </section>
  );
}
