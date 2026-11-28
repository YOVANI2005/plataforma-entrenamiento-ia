// C-03, C-04, C-05, C-06, C-10 · Servicios de dominio. No conocen HTTP ni SQL: reciben dependencias.
import { AppError, validacion, noAutenticado, noEncontrado, conflicto, demasiadas, iaNoDisponible } from '../http/errores.js';
import * as v from '../http/validadores.js';
import { cifrarClave, verificarClave } from '../infra/security/clave.js';
import { firmarToken, verificarToken } from '../infra/security/jwt.js';
import { aplicarGuarda } from './guardaPedagogica.js';
import { analizarPrompt } from './analisisPrompt.js';
import { construirMensajes, palabrasClave } from './constructorPrompt.js';

const esDuplicado = (e) => e && (e.code === 'ER_DUP_ENTRY' || /UNIQUE constraint failed/i.test(String(e.message)));
const publico = (u) => ({ id_usuario: u.id_usuario, nombre_completo: u.nombre_completo, correo_inst: u.correo_inst, fecha_registro: u.fecha_registro });
const paginar = (q) => {
  const limite = q.limite === undefined ? 20 : v.entero(q.limite, 'limite', { min: 1, max: 50 });
  const pagina = q.pagina === undefined ? 1 : v.entero(q.pagina, 'pagina', { min: 1, max: 10000 });
  return { limite, pagina, desplazamiento: (pagina - 1) * limite };
};

// ---------------------------------------------------------------- C-03 autenticación y perfil
export function crearAuthService({ repos, config, limitador, reloj = () => Date.now() }) {
  let hashFalso;
  return {
    async registrar(cuerpo) {
      const nombre = v.texto(cuerpo.nombre_completo, 'nombre_completo', { min: 3, max: 100 });
      const correo = v.correo(cuerpo.correo, config.dominioCorreo);
      const clave = v.clave(cuerpo.password);
      if (cuerpo.consentimiento !== true) throw validacion('Debes aceptar el tratamiento de tus datos personales (Ley 1581 de 2012) para registrarte');
      if (await repos.usuarios.porCorreo(correo)) throw conflicto('Ya existe una cuenta con ese correo');
      const password_hash = await cifrarClave(clave);
      let id;
      try { id = await repos.usuarios.crear({ nombre_completo: nombre, correo_inst: correo, password_hash }); }
      catch (e) { if (esDuplicado(e)) throw conflicto('Ya existe una cuenta con ese correo'); throw e; }
      const usuario = await repos.usuarios.porId(id);
      return { usuario: publico(usuario), token: this.emitirToken(usuario) };
    },
    emitirToken(u) { return firmarToken({ sub: u.id_usuario, correo: u.correo_inst }, config.jwt.secreto, config.jwt.ttlSegundos, reloj()); },
    async iniciarSesion(cuerpo, ip = '') {
      const correo = v.texto(cuerpo.correo, 'correo', { min: 3, max: 100 }).toLowerCase();
      const clave = typeof cuerpo.password === 'string' ? cuerpo.password : '';
      const llave = `${ip}|${correo}`;
      const cupo = limitador.consumir(llave);
      if (!cupo.ok) throw demasiadas('Demasiados intentos fallidos. Espera un momento antes de volver a intentar.', cupo.reintentarEnSegundos);
      const u = await repos.usuarios.porCorreo(correo);
      hashFalso ??= await cifrarClave('clave-de-relleno');
      const valida = await verificarClave(clave, u ? u.password_hash : hashFalso);
      if (!u || !valida || u.estado !== 'Activo') throw noAutenticado('Correo o contraseña incorrectos');
      limitador.reiniciar(llave);
      await repos.usuarios.registrarAcceso(u.id_usuario);
      return { usuario: publico(u), token: this.emitirToken(u) };
    },
    async autenticar(token) {
      const carga = verificarToken(token, config.jwt.secreto, reloj());
      const u = await repos.usuarios.porId(carga.sub);
      if (!u || u.estado !== 'Activo') throw noAutenticado('Cuenta no disponible');
      return { id_usuario: u.id_usuario, correo_inst: u.correo_inst, nombre_completo: u.nombre_completo };
    },
  };
}

export function crearUsuarioService({ repos }) {
  return {
    async perfil(usuario) { return publico(await repos.usuarios.porId(usuario.id_usuario)); },
    async actualizar(usuario, cuerpo) {
      const nombre = v.texto(cuerpo.nombre_completo, 'nombre_completo', { min: 3, max: 100 });
      await repos.usuarios.actualizarNombre(usuario.id_usuario, nombre);
      return publico(await repos.usuarios.porId(usuario.id_usuario));
    },
    async cambiarClave(usuario, cuerpo) {
      const u = await repos.usuarios.porId(usuario.id_usuario);
      if (!(await verificarClave(String(cuerpo.password_actual ?? ''), u.password_hash))) throw noAutenticado('La contraseña actual no es correcta');
      await repos.usuarios.actualizarClave(u.id_usuario, await cifrarClave(v.clave(cuerpo.password_nueva)));
      return { mensaje: 'Contraseña actualizada' };
    },
  };
}

// ---------------------------------------------------------------- C-04 retos
const NIVELES = ['Fácil', 'Medio', 'Difícil'];
export function crearRetoService({ repos }) {
  return {
    async listar(q) {
      const { limite, pagina, desplazamiento } = paginar(q);
      let nivel;
      if (q.nivel) { if (!NIVELES.includes(q.nivel)) throw validacion('El nivel debe ser Fácil, Medio o Difícil'); nivel = q.nivel; }
      const texto = q.q ? v.texto(q.q, 'q', { min: 1, max: 60 }) : undefined;
      const { datos, total } = await repos.retos.listar({ nivel, q: texto, limite, desplazamiento });
      return { datos, total, pagina, limite };
    },
    async obtener(id) {
      const reto = await repos.retos.porId(id);
      if (!reto) throw noEncontrado('El reto no existe');
      return {
        id_reto: reto.id_reto, titulo: reto.titulo, enunciado: reto.enunciado, nivel_dificultad: reto.nivel_dificultad,
        lenguaje: reto.lenguaje, funcion_objetivo: reto.funcion_objetivo,
        ejemplos: reto.casos_prueba.slice(0, 2), pruebas_totales: reto.casos_prueba.length,
      };
    },
  };
}

// ---------------------------------------------------------------- C-06 tutor de IA (RAG + prompt engineering + guarda)
export function crearTutorService({ repos, llm, config, limitadorIA }) {
  async function retoActivo(id) {
    const reto = await repos.retos.porId(id);
    if (!reto) throw noEncontrado('El reto no existe');
    return reto;
  }
  async function consultar(usuario, { tipo, reto, contexto, codigo, prompt, nivel, historial }, extraMeta = {}) {
    const cupo = limitadorIA.consumir(String(usuario.id_usuario));
    if (!cupo.ok) throw demasiadas('Has hecho muchas consultas al tutor en poco tiempo. Tómate un momento para probar lo que ya tienes.', cupo.reintentarEnSegundos);
    const { system, mensajes } = construirMensajes({ tipo, reto, contexto, codigo, prompt, nivel, historial });
    let bruto;
    try { bruto = await llm.completar({ system, mensajes, meta: { tipo, nivel, contexto, ...extraMeta } }); }
    catch (e) { if (e instanceof AppError) throw e; throw iaNoDisponible(); }
    return aplicarGuarda(bruto);
  }
  const guardar = (usuario, reto, tipo, prompt, r) => repos.interacciones.crear({
    id_usuario: usuario.id_usuario, id_reto: reto ? reto.id_reto : null, tipo,
    prompt_estudiante: prompt, respuesta_ia: r.texto, filtrada: r.filtrada, proveedor: llm.nombre,
  });

  return {
    async pedirPista(usuario, idReto, cuerpo) {
      const reto = await retoActivo(idReto);
      const prompt = v.texto(cuerpo.prompt, 'prompt', { min: 5, max: config.limites.promptMax });
      const codigo = cuerpo.codigo ? v.codigo(cuerpo.codigo, 'codigo', config.limites.codigoMax) : null;
      const previas = await repos.interacciones.contar(usuario.id_usuario, reto.id_reto, 'Pista');
      const nivel = Math.min(3, previas + 1);
      const r = await consultar(usuario, { tipo: 'Pista', reto, contexto: reto.contexto_rag, codigo, prompt, nivel });
      const id = await guardar(usuario, reto, 'Pista', prompt, r);
      return { id_interaccion: id, respuesta: r.texto, filtrada: r.filtrada, nivel_pista: nivel, analisis_prompt: analizarPrompt(prompt) };
    },
    async refactorizar(usuario, idReto, cuerpo) {
      const reto = await retoActivo(idReto);
      const codigo = v.codigo(cuerpo.codigo, 'codigo', config.limites.codigoMax);
      const prompt = cuerpo.prompt ? v.texto(cuerpo.prompt, 'prompt', { min: 3, max: config.limites.promptMax }) : 'Quiero mejorar la calidad de mi solución.';
      const r = await consultar(usuario, { tipo: 'Refactor', reto, contexto: reto.contexto_rag, codigo, prompt });
      const id = await guardar(usuario, reto, 'Refactor', prompt, r);
      return { id_interaccion: id, respuesta: r.texto, filtrada: r.filtrada, analisis_prompt: analizarPrompt(prompt) };
    },
    async conversarLibre(usuario, cuerpo) {
      const mensaje = v.texto(cuerpo.mensaje, 'mensaje', { min: 3, max: config.limites.promptMax });
      const historial = await repos.interacciones.ultimasLibres(usuario.id_usuario, 4);
      const fragmentos = await repos.retos.buscarContexto(palabrasClave(mensaje), 2);
      const contexto = fragmentos.map((f) => `[${f.titulo}] ${f.contexto_rag}`).join('\n').slice(0, 1500) || null;
      const r = await consultar(usuario, { tipo: 'Libre', reto: null, contexto, prompt: mensaje, historial });
      const id = await guardar(usuario, null, 'Libre', mensaje, r);
      return { id_interaccion: id, respuesta: r.texto, filtrada: r.filtrada, analisis_prompt: analizarPrompt(mensaje), contexto_usado: fragmentos.map((f) => f.titulo) };
    },
    // Retroalimentación de un intento evaluado. Si la IA falla, responde con un mensaje de respaldo (RNF-04).
    async retroalimentar(usuario, reto, codigo, { pasadas, totales, mensaje }) {
      const resumen = `Resultado de las pruebas: ${pasadas} de ${totales}.${mensaje ? ` Observación: ${mensaje}` : ''}`;
      try {
        const r = await consultar(usuario, { tipo: 'Evaluacion', reto, contexto: reto.contexto_rag, codigo, prompt: resumen }, { pasadas, totales });
        return { ...r, proveedor: llm.nombre, prompt: resumen };
      } catch (e) {
        if (e instanceof AppError && e.codigo === 'DEMASIADAS_PETICIONES') throw e;
        const texto = pasadas === totales
          ? 'Tu solución pasó todas las pruebas. El tutor de IA no está disponible ahora; cuando vuelva, prueba la refactorización guiada.'
          : `Tu solución pasó ${pasadas} de ${totales} pruebas. El tutor de IA no está disponible ahora: prueba tu función a mano con los ejemplos del enunciado y con casos límite.`;
        return { texto, filtrada: false, proveedor: 'respaldo', prompt: resumen };
      }
    },
  };
}

// ---------------------------------------------------------------- C-05 evaluación de intentos
const VISIBLES = 2;
export function crearEvaluadorService({ db, crearRepos, repos, tutor, ejecutor, config }) {
  return {
    async enviarIntento(usuario, idReto, cuerpo) {
      const reto = await repos.retos.porId(idReto);
      if (!reto) throw noEncontrado('El reto no existe');
      const codigo = v.codigo(cuerpo.codigo, 'codigo', config.limites.codigoMax);
      if (cuerpo.lenguaje && cuerpo.lenguaje !== reto.lenguaje) throw validacion(`Este reto se resuelve en ${reto.lenguaje}`);
      const casos = reto.casos_prueba;

      const usados = (reto.patrones_prohibidos || []).filter((p) => new RegExp(p).test(codigo));
      let resultado;
      if (usados.length) {
        resultado = { ok: true, bloqueado: true, mensaje: 'Tu solución usa un recurso que este reto no permite (lee el enunciado con atención).', resultados: casos.map(() => ({ pasa: false })) };
      } else {
        resultado = await ejecutor.ejecutar({ codigo, funcion: reto.funcion_objetivo, casos });
      }
      const resultados = resultado.ok ? resultado.resultados : casos.map(() => ({ pasa: false }));
      const pasadas = resultados.filter((r) => r.pasa).length;
      const totales = casos.length;
      const puntaje = Math.round((5 * pasadas / totales) * 100) / 100;
      const estado = pasadas === totales ? 'Aprobado' : 'Rechazado';
      const mensaje = resultado.mensaje || null;
      const detalle = resultados.map((r, i) => ({
        caso: i + 1, pasa: r.pasa,
        ...(i < VISIBLES ? { entrada: casos[i].args, esperado: casos[i].esperado, obtenido: r.obtenido ?? null, error: r.error ?? null } : {}),
      }));

      // La llamada a la IA se hace fuera de la transacción para no retener la conexión mientras se espera la red.
      const retro = await tutor.retroalimentar(usuario, reto, codigo, { pasadas, totales, mensaje });

      const idIntento = await db.transaction(async (tx) => {
        const r = crearRepos(tx);
        const id = await r.intentos.crear({
          id_usuario: usuario.id_usuario, id_reto: reto.id_reto, codigo_enviado: codigo, lenguaje: reto.lenguaje,
          estado, pruebas_pasadas: pasadas, pruebas_totales: totales, detalle_ejecucion: JSON.stringify({ mensaje, casos: detalle }),
        });
        await r.evaluaciones.crear({ id_intento: id, puntaje, retroalimentacion_ia: retro.texto });
        await r.interacciones.crear({
          id_usuario: usuario.id_usuario, id_reto: reto.id_reto, tipo: 'Evaluacion',
          prompt_estudiante: retro.prompt, respuesta_ia: retro.texto, filtrada: retro.filtrada, proveedor: retro.proveedor,
        });
        return id;
      });
      return { id_intento: idIntento, estado, pruebas_pasadas: pasadas, pruebas_totales: totales, puntaje, mensaje, casos: detalle, retroalimentacion: { texto: retro.texto, filtrada: retro.filtrada } };
    },
  };
}

// ---------------------------------------------------------------- C-10 historial y progreso
const TIPOS = ['Pista', 'Refactor', 'Libre', 'Evaluacion'];
export function crearProgresoService({ repos }) {
  return {
    async historial(usuario, q) {
      const { limite, pagina, desplazamiento } = paginar(q);
      let tipo;
      if (q.tipo) { if (!TIPOS.includes(q.tipo)) throw validacion('Tipo de interacción no válido'); tipo = q.tipo; }
      const idReto = q.reto ? v.entero(q.reto, 'reto') : undefined;
      const { datos, total } = await repos.interacciones.listar(usuario.id_usuario, { idReto, tipo, limite, desplazamiento });
      return { datos, total, pagina, limite };
    },
    async progreso(usuario) {
      const retos = await repos.intentos.progresoPorReto(usuario.id_usuario);
      const puntajes = retos.filter((r) => r.mejor_puntaje !== null).map((r) => r.mejor_puntaje);
      return {
        resumen: {
          retos_intentados: retos.length,
          retos_aprobados: retos.filter((r) => r.aprobado).length,
          total_intentos: retos.reduce((s, r) => s + r.intentos, 0),
          puntaje_promedio: puntajes.length ? Math.round((puntajes.reduce((a, b) => a + b, 0) / puntajes.length) * 100) / 100 : null,
          total_interacciones: await repos.interacciones.totalDeUsuario(usuario.id_usuario),
        },
        retos,
        ultimos_intentos: await repos.intentos.ultimos(usuario.id_usuario, 5),
      };
    },
    async detalleIntento(usuario, id) {
      const i = await repos.intentos.porIdDeUsuario(id, usuario.id_usuario);
      if (!i) throw noEncontrado('El intento no existe');
      const det = i.detalle_ejecucion ? JSON.parse(i.detalle_ejecucion) : { mensaje: null, casos: [] };
      return {
        id_intento: i.id_intento, id_reto: i.id_reto, titulo_reto: i.titulo_reto, estado: i.estado,
        pruebas_pasadas: i.pruebas_pasadas, pruebas_totales: i.pruebas_totales, puntaje: i.puntaje === null ? null : Number(i.puntaje),
        codigo_enviado: i.codigo_enviado, mensaje: det.mensaje, casos: det.casos, retroalimentacion: i.retroalimentacion_ia, fecha_envio: i.fecha_envio,
      };
    },
  };
}
