export function Aviso({ tipo = 'error', children }) {
  if (!children) return null;
  return <div role={tipo === 'error' ? 'alert' : 'status'} className={`aviso aviso-${tipo}`}>{children}</div>;
}

export function Cargando({ texto = 'Cargando…' }) {
  return <p className="cargando" role="status">{texto}</p>;
}

export function Campo({ etiqueta, id, ayuda, ...props }) {
  return (
    <div className="campo">
      <label htmlFor={id}>{etiqueta}</label>
      <input id={id} aria-describedby={ayuda ? `${id}-ayuda` : undefined} {...props} />
      {ayuda && <small id={`${id}-ayuda`}>{ayuda}</small>}
    </div>
  );
}
