// Tabla de rutas de la API (EP-01 a EP-15). Cada ruta indica si exige sesión.
import * as v from './validadores.js';

export function construirRutas(s) {
  const id = (c) => v.entero(c.params.id, 'id');
  return [
    { id: 'EP-15', metodo: 'GET', ruta: '/api/salud', publica: true, manejar: async () => ({ cuerpo: { estado: 'ok' } }) },
    { id: 'EP-01', metodo: 'POST', ruta: '/api/auth/registro', publica: true, manejar: async (c) => ({ status: 201, cuerpo: await s.auth.registrar(c.cuerpo) }) },
    { id: 'EP-02', metodo: 'POST', ruta: '/api/auth/login', publica: true, manejar: async (c) => ({ cuerpo: await s.auth.iniciarSesion(c.cuerpo, c.ip) }) },
    { id: 'EP-03', metodo: 'GET', ruta: '/api/usuarios/me', manejar: async (c) => ({ cuerpo: await s.usuarios.perfil(c.usuario) }) },
    { id: 'EP-04', metodo: 'PATCH', ruta: '/api/usuarios/me', manejar: async (c) => ({ cuerpo: await s.usuarios.actualizar(c.usuario, c.cuerpo) }) },
    { id: 'EP-05', metodo: 'PATCH', ruta: '/api/usuarios/me/password', manejar: async (c) => ({ cuerpo: await s.usuarios.cambiarClave(c.usuario, c.cuerpo) }) },
    { id: 'EP-06', metodo: 'GET', ruta: '/api/retos', manejar: async (c) => ({ cuerpo: await s.retos.listar(c.query) }) },
    { id: 'EP-07', metodo: 'GET', ruta: '/api/retos/:id', manejar: async (c) => ({ cuerpo: await s.retos.obtener(id(c)) }) },
    { id: 'EP-08', metodo: 'POST', ruta: '/api/retos/:id/pista', manejar: async (c) => ({ cuerpo: await s.tutor.pedirPista(c.usuario, id(c), c.cuerpo) }) },
    { id: 'EP-09', metodo: 'POST', ruta: '/api/retos/:id/intentos', manejar: async (c) => ({ status: 201, cuerpo: await s.evaluador.enviarIntento(c.usuario, id(c), c.cuerpo) }) },
    { id: 'EP-10', metodo: 'POST', ruta: '/api/retos/:id/refactor', manejar: async (c) => ({ cuerpo: await s.tutor.refactorizar(c.usuario, id(c), c.cuerpo) }) },
    { id: 'EP-11', metodo: 'POST', ruta: '/api/libre/mensajes', manejar: async (c) => ({ cuerpo: await s.tutor.conversarLibre(c.usuario, c.cuerpo) }) },
    { id: 'EP-12', metodo: 'GET', ruta: '/api/interacciones', manejar: async (c) => ({ cuerpo: await s.progreso.historial(c.usuario, c.query) }) },
    { id: 'EP-13', metodo: 'GET', ruta: '/api/progreso', manejar: async (c) => ({ cuerpo: await s.progreso.progreso(c.usuario) }) },
    { id: 'EP-14', metodo: 'GET', ruta: '/api/intentos/:id', manejar: async (c) => ({ cuerpo: await s.progreso.detalleIntento(c.usuario, id(c)) }) },
  ];
}
