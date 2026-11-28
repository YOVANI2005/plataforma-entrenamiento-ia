import { crearLlmMock } from './mock.js';
import { crearLlmOpenAI } from './openaiCompat.js';

export function crearLlm(cfg) {
  if (cfg.proveedor === 'openai_compat') return crearLlmOpenAI(cfg);
  return crearLlmMock();
}
