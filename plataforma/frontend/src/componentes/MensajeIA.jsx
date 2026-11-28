export default function MensajeIA({ rol, texto, filtrada }) {
  return (
    <div className={`mensaje mensaje-${rol}`}>
      <span className="rol">{rol === 'ia' ? 'Tutor IA' : 'Tú'}</span>
      <p>{texto}</p>
      {filtrada && <small className="filtrada">El tutor intentó mostrar código y la plataforma lo omitió: la idea es que lo escribas tú.</small>}
    </div>
  );
}
