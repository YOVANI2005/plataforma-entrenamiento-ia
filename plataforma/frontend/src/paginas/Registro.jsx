import { useState } from 'react';
import { api } from '../api.js';
import { Aviso, Campo } from '../componentes/Aviso.jsx';

// P-01 · CU-01
export default function Registro({ alIniciar }) {
  const [f, setF] = useState({ nombre_completo: '', correo: '', password: '', consentimiento: false });
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const cambiar = (campo) => (e) => setF({ ...f, [campo]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  async function enviar(e) {
    e.preventDefault();
    setError(''); setEnviando(true);
    try { alIniciar(await api('/auth/registro', { metodo: 'POST', cuerpo: f })); }
    catch (err) { setError(err.message); setEnviando(false); }
  }
  return (
    <section className="tarjeta estrecha">
      <h1>Crear cuenta</h1>
      <p>Usa tu correo institucional de la UNIAJC.</p>
      <form onSubmit={enviar} noValidate>
        <Campo id="nombre" etiqueta="Nombre completo" value={f.nombre_completo} onChange={cambiar('nombre_completo')} autoComplete="name" required />
        <Campo id="correo" etiqueta="Correo institucional" type="email" value={f.correo} onChange={cambiar('correo')} autoComplete="email" placeholder="usuario@uniajc.edu.co" required />
        <Campo id="password" etiqueta="Contraseña" type="password" value={f.password} onChange={cambiar('password')} autoComplete="new-password" ayuda="Mínimo 8 caracteres, con letras y números." required />
        <label className="casilla">
          <input type="checkbox" checked={f.consentimiento} onChange={cambiar('consentimiento')} />
          Autorizo el tratamiento de mis datos personales para fines académicos de este proyecto, conforme a la Ley 1581 de 2012.
        </label>
        <Aviso>{error}</Aviso>
        <button className="primario" disabled={enviando}>{enviando ? 'Creando…' : 'Crear cuenta'}</button>
      </form>
      <p className="pie">¿Ya tienes cuenta? <a href="#/login">Inicia sesión</a></p>
    </section>
  );
}
