// Muestra al estudiante qué tan bien formuló su consulta (entrenamiento en Prompt Engineering).
export default function AnalisisPrompt({ analisis }) {
  if (!analisis) return null;
  return (
    <div className="analisis" role="group" aria-label="Calidad de tu consulta">
      <strong>Calidad de tu consulta: {analisis.puntaje} / {analisis.maximo}</strong>
      <div className="medidor" role="img" aria-label={`${analisis.puntaje} de ${analisis.maximo}`}>
        {Array.from({ length: analisis.maximo }, (_, i) => <span key={i} className={i < analisis.puntaje ? 'lleno' : ''} />)}
      </div>
      {analisis.sugerencias.length > 0 && (
        <ul>{analisis.sugerencias.map((s) => <li key={s}>{s}</li>)}</ul>
      )}
    </div>
  );
}
