import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Aviso, Campo, Cargando } from '../componentes/Aviso.jsx';

// P-08 · CU-12
export default function Perfil({ alActualizar }) {
  const [perfil, setPerfil] = useState(null);
  const [nombre, setNombre] = useState('');
  const [claves, setClaves] = useState({ password_actual: '', password_nueva: '' });
  const [msg, setMsg] = useState({ nombre: null, clave: null });

  useEffect(() => { api('/usuarios/me').then((p) => { setPerfil(p); setNombre(p.nombre_completo); }).catch((e) => setMsg({ nombre: { tipo: 'error', texto: e.message } })); }, []);

  async function guardarNombre(e) {
    e.preventDefault();
    try { const p = await api('/usuarios/me', { metodo: 'PATCH', cuerpo: { nombre_completo: nombre } }); setPerfil(p); alActualizar?.(p); setMsg((m) => ({ ...m, nombre: { tipo: 'exito', texto: 'Nombre actualizado' } })); }
    catch (err) { setMsg((m) => ({ ...m, nombre: { tipo: 'error', texto: err.message } })); }
  }
  async function cambiarClave(e) {
    e.preventDefault();
    try { const r = await api('/usuarios/me/password', { metodo: 'PATCH', cuerpo: claves }); setClaves({ password_actual: '', password_nueva: '' }); setMsg((m) => ({ ...m, clave: { tipo: 'exito', texto: r.mensaje } })); }
    catch (err) { setMsg((m) => ({ ...m, clave: { tipo: 'error', texto: err.message } })); }
  }

  if (!perfil) return msg.nombre ? <Aviso>{msg.nombre.texto}</Aviso> : <Cargando />;
  return (
    <section className="estrecha-media">
      <h1>Mi perfil</h1>
      <p className="tenue">{perfil.correo_inst}</p>
      <form onSubmit={guardarNombre} className="tarjeta">
        <h2>Datos personales</h2>
        <Campo id="nombre" etiqueta="Nombre completo" value={nombre} onChange={(e) => setNombre(e.target.value)} />
        <Aviso tipo={msg.nombre?.tipo}>{msg.nombre?.texto}</Aviso>
        <button className="primario">Guardar</button>
      </form>
      <form onSubmit={cambiarClave} className="tarjeta">
        <h2>Cambiar contraseña</h2>
        <Campo id="actual" etiqueta="Contraseña actual" type="password" autoComplete="current-password" value={claves.password_actual} onChange={(e) => setClaves({ ...claves, password_actual: e.target.value })} />
        <Campo id="nueva" etiqueta="Contraseña nueva" type="password" autoComplete="new-password" value={claves.password_nueva} onChange={(e) => setClaves({ ...claves, password_nueva: e.target.value })} ayuda="Mínimo 8 caracteres, con letras y números." />
        <Aviso tipo={msg.clave?.tipo}>{msg.clave?.texto}</Aviso>
        <button className="primario">Actualizar contraseña</button>
      </form>
    </section>
  );
}
