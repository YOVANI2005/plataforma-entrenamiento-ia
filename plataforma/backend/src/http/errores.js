// Errores de aplicación con código HTTP y código funcional estable.
export class AppError extends Error {
  constructor(status, codigo, mensaje, detalles) {
    super(mensaje);
    this.status = status;
    this.codigo = codigo;
    this.detalles = detalles;
  }
}
export const validacion = (m, d) => new AppError(400, 'VALIDACION', m, d);
export const noAutenticado = (m = 'Debes iniciar sesión') => new AppError(401, 'NO_AUTENTICADO', m);
export const noEncontrado = (m = 'Recurso no encontrado') => new AppError(404, 'NO_ENCONTRADO', m);
export const conflicto = (m) => new AppError(409, 'CONFLICTO', m);
export const demasiadas = (m, segundos) => new AppError(429, 'DEMASIADAS_PETICIONES', m, { reintentarEnSegundos: segundos });
export const iaNoDisponible = (m = 'El tutor de IA no está disponible en este momento. Intenta de nuevo en unos minutos.') => new AppError(503, 'IA_NO_DISPONIBLE', m);
