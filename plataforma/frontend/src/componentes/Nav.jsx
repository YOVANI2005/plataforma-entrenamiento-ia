const ENLACES = [
  ['catalogo', '#/retos', 'Retos'],
  ['libre', '#/libre', 'Modo libre'],
  ['historial', '#/historial', 'Historial'],
  ['progreso', '#/progreso', 'Mi progreso'],
  ['perfil', '#/perfil', 'Perfil'],
];

export default function Nav({ sesion, ruta, alSalir }) {
  return (
    <header className="barra">
      <div className="barra-interior">
        <a className="marca" href={sesion ? '#/retos' : '#/login'}>Entrenamiento IA · UNIAJC</a>
        {sesion && (
          <nav aria-label="Principal" className="enlaces">
            {ENLACES.map(([id, href, texto]) => (
              <a key={id} href={href} aria-current={ruta === id || (id === 'catalogo' && ruta === 'reto') ? 'page' : undefined}>{texto}</a>
            ))}
            <button type="button" className="enlace-boton" onClick={alSalir}>Cerrar sesión</button>
          </nav>
        )}
      </div>
    </header>
  );
}
