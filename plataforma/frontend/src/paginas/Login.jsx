import { useState } from 'react';
import { api } from '../api.js';
import { Aviso, Campo } from '../componentes/Aviso.jsx';

// P-02 · CU-02
export default function Login({ alIniciar }) {
  const [f, setF] = useState({ correo: '', password: '' });
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    setError(''); setEnviando(true);
    try { alIniciar(await api('/auth/login', { metodo: 'POST', cuerpo: f })); }
    catch (err) { setError(err.message); setEnviando(false); }
  }
  return (
    <section className="tarjeta estrecha">
      <h1>Iniciar sesión</h1>
      <form onSubmit={enviar} noValidate>
        <Campo id="correo" etiqueta="Correo institucional" type="email" value={f.correo} onChange={(e) => setF({ ...f, correo: e.target.value })} autoComplete="email" required />
        <Campo id="password" etiqueta="Contraseña" type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} autoComplete="current-password" required />
        <Aviso>{error}</Aviso>
        <button className="primario" disabled={enviando}>{enviando ? 'Entrando…' : 'Entrar'}</button>
      </form>
      <p className="pie">¿Primera vez? <a href="#/registro">Crea tu cuenta</a></p>
    </section>
  );
}
