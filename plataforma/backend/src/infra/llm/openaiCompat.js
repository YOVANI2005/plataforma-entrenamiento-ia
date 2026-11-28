// C-07 · Cliente para cualquier servicio compatible con la API de chat completions
// (OpenAI y varios proveedores que exponen el mismo formato). Usa fetch nativo de Node.
export function crearLlmOpenAI({ baseUrl, apiKey, modelo, timeoutMs = 20000, fetchFn = fetch }) {
  return {
    nombre: 'openai_compat',
    async completar({ system, mensajes }) {
      const control = new AbortController();
      const temporizador = setTimeout(() => control.abort(), timeoutMs);
      try {
        const res = await fetchFn(`${baseUrl.replace(/\/$/, '')}/chat/completions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify({
            model: modelo, temperature: 0.3, max_tokens: 500,
            messages: [{ role: 'system', content: system }, ...mensajes],
          }),
          signal: control.signal,
        });
        if (!res.ok) throw new Error(`El servicio de IA respondió HTTP ${res.status}`);
        const datos = await res.json();
        const contenido = datos?.choices?.[0]?.message?.content;
        if (typeof contenido !== 'string' || !contenido.trim()) throw new Error('El servicio de IA devolvió una respuesta vacía');
        return contenido;
      } finally {
        clearTimeout(temporizador);
      }
    },
  };
}
