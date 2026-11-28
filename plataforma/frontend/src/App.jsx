import { useEffect, useState, useCallback } from 'react';
import { leerSesion, guardarSesion } from './api.js';
import Nav from './componentes/Nav.jsx';
import Registro from './paginas/Registro.jsx';
import Login from './paginas/Login.jsx';
import Catalogo from './paginas/Catalogo.jsx';
import Reto from './paginas/Reto.jsx';
import Libre from './paginas/Libre.jsx';
import Historial from './paginas/Historial.jsx';
import Progreso from './paginas/Progreso.jsx';
import Perfil from './paginas/Perfil.jsx';

export function resolverRuta(hash, autenticado) {
  const ruta = (hash || '').replace(/^#/, '') || '/';
  const publicas = ['/login', '/registro'];
  if (!autenticado && !publicas.includes(ruta)) return { nombre: 'login' };
  if (autenticado && publicas.includes(ruta)) return { nombre: 'catalogo' };
  const reto = /^\/retos\/(\d+)$/.exec(ruta);
  if (reto) return { nombre: 'reto', id: Number(reto[1]) };
  switch (ruta) {
    case '/registro': return { nombre: 'registro' };
    case '/login': return { nombre: 'login' };
    case '/libre': return { nombre: 'libre' };
    case '/historial': return { nombre: 'historial' };
    case '/progreso': return { nombre: 'progreso' };
    case '/perfil': return { nombre: 'perfil' };
    default: return { nombre: autenticado ? 'catalogo' : 'login' };
  }
}

export default function App() {
  const [sesion, setSesion] = useState(() => leerSesion());
  const [hash, setHash] = useState(() => (typeof window === 'undefined' ? '' : window.location.hash));

  useEffect(() => {
    const alCambiar = () => setHash(window.location.hash);
    const alExpirar = () => { setSesion(null); window.location.hash = '#/login'; };
    window.addEventListener('hashchange', alCambiar);
    window.addEventListener('sesion-expirada', alExpirar);
    return () => { window.removeEventListener('hashchange', alCambiar); window.removeEventListener('sesion-expirada', alExpirar); };
  }, []);

  const iniciar = useCallback((datos) => { guardarSesion(datos); setSesion(datos); window.location.hash = '#/retos'; }, []);
  const salir = useCallback(() => { guardarSesion(null); setSesion(null); window.location.hash = '#/login'; }, []);

  const ruta = resolverRuta(hash, Boolean(sesion));
  const paginas = {
    registro: <Registro alIniciar={iniciar} />,
    login: <Login alIniciar={iniciar} />,
    catalogo: <Catalogo />,
    reto: <Reto key={ruta.id} id={ruta.id} />,
    libre: <Libre />,
    historial: <Historial />,
    progreso: <Progreso />,
    perfil: <Perfil alActualizar={(usuario) => { const s = { ...sesion, usuario }; guardarSesion(s); setSesion(s); }} />,
  };

  return (
    <>
      <a className="saltar" href="#contenido">Saltar al contenido</a>
      <Nav sesion={sesion} ruta={ruta.nombre} alSalir={salir} />
      <main id="contenido" className="contenedor">{paginas[ruta.nombre]}</main>
    </>
  );
}
