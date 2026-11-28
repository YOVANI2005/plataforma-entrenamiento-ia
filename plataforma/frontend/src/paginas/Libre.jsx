import { useState } from 'react';
import { api } from '../api.js';
import { Aviso, Cargando } from '../componentes/Aviso.jsx';
import AnalisisPrompt from '../componentes/AnalisisPrompt.jsx';
import MensajeIA from '../componentes/MensajeIA.jsx';

// P-05 · CU-09
export default function Libre() {
  const [mensaje, setMensaje] = useState('');
  const [chat, setChat] = useState([]);
  const [analisis, setAnalisis] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');

  async function enviar(e) {
    e.preventDefault();
    const texto = mensaje.trim();
    if (texto.length < 3) { setError('Escribe tu pregunta (mínimo 3 caracteres).'); return; }
    setError(''); setOcupado(true); setMensaje('');
    setChat((c) => [...c, { rol: 'tu', texto }]);
    try {
      const r = await api('/libre/mensajes', { metodo: 'POST', cuerpo: { mensaje: texto } });
      setChat((c) => [...c, { rol: 'ia', texto: r.respuesta, filtrada: r.filtrada }]);
      setAnalisis(r.analisis_prompt);
    } catch (err) { setError(err.message); }
    finally { setOcupado(false); }
  }
  return (
    <section className="estrecha-media">
      <h1>Modo libre</h1>
      <p>Conversa sobre programación sin un reto concreto. El tutor sigue guiándote en lugar de darte código hecho.</p>
      <div className="chat grande" aria-live="polite">
        {chat.length === 0 && <p className="tenue">Empieza con una pregunta, por ejemplo: «¿cómo pienso un problema de búsqueda?»</p>}
        {chat.map((m, i) => <MensajeIA key={i} {...m} />)}
        {ocupado && <Cargando texto="El tutor está pensando…" />}
      </div>
      <AnalisisPrompt analisis={analisis} />
      <Aviso>{error}</Aviso>
      <form onSubmit={enviar}>
        <label htmlFor="mensaje">Tu mensaje</label>
        <textarea id="mensaje" rows={3} value={mensaje} onChange={(e) => setMensaje(e.target.value)} />
        <button className="primario" disabled={ocupado}>Enviar</button>
      </form>
    </section>
  );
}
