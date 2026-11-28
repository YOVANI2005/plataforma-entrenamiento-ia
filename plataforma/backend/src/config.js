// C-02 · Configuración centralizada. Todo sale de variables de entorno.
export function cargarConfig(env = process.env) {
  const num = (v, d) => (v === undefined || v === '' ? d : Number(v));
  const config = {
    puerto: num(env.PORT, 3000),
    jwt: {
      secreto: env.JWT_SECRET || '',
      ttlSegundos: num(env.JWT_TTL_SECONDS, 7200),
    },
    dominioCorreo: (env.ALLOWED_EMAIL_DOMAIN || 'uniajc.edu.co').toLowerCase(),
    corsOrigen: env.CORS_ORIGIN || 'http://localhost:5173',
    db: {
      host: env.DB_HOST || 'localhost',
      port: num(env.DB_PORT, 3306),
      user: env.DB_USER || 'tdg_api',
      password: env.DB_PASSWORD || '',
      database: env.DB_NAME || 'uniajc_ia_training',
    },
    llm: {
      proveedor: env.LLM_PROVIDER || 'mock',
      baseUrl: env.LLM_BASE_URL || 'https://api.openai.com/v1',
      apiKey: env.LLM_API_KEY || '',
      modelo: env.LLM_MODEL || 'gpt-4o-mini',
      timeoutMs: num(env.LLM_TIMEOUT_MS, 20000),
    },
    limites: {
      codigoMax: 10000,
      promptMax: 2000,
      loginIntentos: 5,
      loginVentanaMs: 15 * 60 * 1000,
      iaPeticiones: 20,
      iaVentanaMs: 10 * 60 * 1000,
    },
    ejecucion: { timeoutMs: 3000 },
  };
  return config;
}

export function validarConfig(config) {
  const errores = [];
  if (config.jwt.secreto.length < 32) errores.push('JWT_SECRET debe tener al menos 32 caracteres');
  if (config.llm.proveedor === 'openai_compat' && !config.llm.apiKey) errores.push('LLM_API_KEY es obligatoria con LLM_PROVIDER=openai_compat');
  return errores;
}
