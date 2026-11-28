import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Aviso, Cargando } from '../componentes/Aviso.jsx';
import AnalisisPrompt from '../componentes/AnalisisPrompt.jsx';
import MensajeIA from '../componentes/MensajeIA.jsx';

// P-04 · CU-04, CU-05, CU-06, CU-07, CU-08
export default function Reto({ id }) {
  const [reto, setReto] = useState(null);
  const [errorCarga, setErrorCarga] = useState('');
  const [codigo, setCodigo] = useState('');
  const [prompt, setPrompt] = useState('');
  const [chat, setChat] = useState([]);
  const [analisis, setAnalisis] = useState(null);
  const [resultado, setResultado] = useState(null);
  const [ocupado, setOcupado] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api(`/retos/${id}`).then((r) => { setReto(r); setCodigo(`function ${r.funcion_objetivo}() {\n  // escribe tu solución aquí\n}\n`); })
      .catch((e) => setErrorCarga(e.message));
  }, [id]);

  async function accion(nombre, ruta, cuerpo, alTerminar) {
    setError(''); setOcupado(nombre);
    try { alTerminar(await api(ruta, { metodo: 'POST', cuerpo })); }
    catch (e) { setError(e.message); }
    finally { setOcupado(''); }
  }
  const agregarIA = (r, extra = '') => setChat((c) => [...c, { rol: 'ia', texto: `${r.respuesta}${extra}`, filtrada: r.filtrada }]);

  const pedirPista = (e) => {
    e.preventDefault();
    const texto = prompt.trim();
    if (texto.length < 5) { setError('Escribe tu duda con un poco más de detalle (mínimo 5 caracteres).'); return; }
    setChat((c) => [...c, { rol: 'tu', texto }]);
    setPrompt('');
    accion('pista', `/retos/${id}/pista`, { prompt: texto, codigo }, (r) => { agregarIA(r); setAnalisis(r.analisis_prompt); });
  };
  const evaluar = () => accion('evaluar', `/retos/${id}/intentos`, { codigo }, setResultado);
  const refactorizar = () => accion('refactor', `/retos/${id}/refactor`, { codigo }, (r) => { setChat((c) => [...c, { rol: 'tu', texto: 'Quiero refactorizar mi solución.' }]); agregarIA(r); });

  if (errorCarga) return <Aviso>{errorCarga}</Aviso>;
  if (!reto) return <Cargando />;
  return (
    <section className="espacio">
      <div className="columna">
        <p><a href="#/retos">← Volver a los retos</a></p>
        <h1>{reto.titulo}</h1>
        <p className="tenue">{reto.nivel_dificultad} · {reto.lenguaje} · {reto.pruebas_totales} pruebas</p>
        <p>{reto.enunciado}</p>
        <h2>Ejemplos</h2>
        <ul className="ejemplos">
          {reto.ejemplos.map((e, i) => (
            <li key={i}><code>{reto.funcion_objetivo}({e.args.map((a) => JSON.stringify(a)).join(', ')})</code> → <code>{JSON.stringify(e.esperado)}</code></li>
          ))}
        </ul>
        <label htmlFor="codigo"><strong>Tu solución</strong></label>
        <textarea id="codigo" className="editor" spellCheck="false" value={codigo} onChange={(e) => setCodigo(e.target.value)} rows={14} />
        <div className="acciones">
          <button className="primario" onClick={evaluar} disabled={Boolean(ocupado)}>{ocupado === 'evaluar' ? 'Evaluando…' : 'Evaluar mi solución'}</button>
          <button onClick={refactorizar} disabled={Boolean(ocupado)}>{ocupado === 'refactor' ? 'Pensando…' : 'Refactorización guiada'}</button>
        </div>
        <Aviso>{error}</Aviso>
        {resultado && (
          <div className="resultado" aria-live="polite">
            <h2>Resultado: <span className={resultado.estado === 'Aprobado' ? 'ok' : 'mal'}>{resultado.estado}</span></h2>
            <p>{resultado.pruebas_pasadas} de {resultado.pruebas_totales} pruebas · puntaje {resultado.puntaje} / 5</p>
            {resultado.mensaje && <Aviso tipo="info">{resultado.mensaje}</Aviso>}
            <ul>
              {resultado.casos.map((c) => (
                <li key={c.caso}>Caso {c.caso}: {c.pasa ? '✔ correcto' : '✘ no pasa'}
                  {'esperado' in c && !c.pasa && <> · esperado <code>{JSON.stringify(c.esperado)}</code>, obtuviste <code>{c.error ?? c.obtenido ?? '—'}</code></>}
                </li>
              ))}
            </ul>
            <MensajeIA rol="ia" texto={resultado.retroalimentacion.texto} filtrada={resultado.retroalimentacion.filtrada} />
          </div>
        )}
      </div>
      <aside className="columna tutor" aria-label="Tutor IA">
        <h2>Tutor IA</h2>
        <p className="tenue">Pregunta con tus palabras. El tutor te da pistas, no la solución.</p>
        <div className="chat" aria-live="polite">
          {chat.length === 0 && <p className="tenue">Aún no has preguntado nada.</p>}
          {chat.map((m, i) => <MensajeIA key={i} {...m} />)}
          {ocupado === 'pista' && <Cargando texto="El tutor está pensando…" />}
        </div>
        <AnalisisPrompt analisis={analisis} />
        <form onSubmit={pedirPista}>
          <label htmlFor="prompt">Tu consulta</label>
          <textarea id="prompt" rows={4} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Cuéntale qué intentaste y dónde te trabaste…" />
          <button className="primario" disabled={Boolean(ocupado)}>Pedir pista</button>
        </form>
      </aside>
    </section>
  );
}
