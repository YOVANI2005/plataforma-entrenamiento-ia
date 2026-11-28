// C-08 · Repositorios: único lugar donde vive SQL. Consultas portables (placeholders ?).
const json = (v) => (typeof v === 'string' ? JSON.parse(v) : v ?? null);
const entero = (v, def, min, max) => {
  const n = Number(v);
  return Number.isInteger(n) ? Math.min(Math.max(n, min), max) : def;
};

export function crearRepos(db) {
  const usuarios = {
    async crear({ nombre_completo, correo_inst, password_hash }) {
      const r = await db.run(
        `INSERT INTO usuarios (nombre_completo, correo_inst, password_hash, consentimiento_datos, fecha_consentimiento)
         VALUES (?, ?, ?, 1, CURRENT_TIMESTAMP)`, [nombre_completo, correo_inst, password_hash]);
      return r.insertId;
    },
    async porCorreo(correo) { return (await db.query('SELECT * FROM usuarios WHERE correo_inst = ?', [correo]))[0] || null; },
    async porId(id) { return (await db.query('SELECT * FROM usuarios WHERE id_usuario = ?', [id]))[0] || null; },
    async actualizarNombre(id, nombre) { await db.run('UPDATE usuarios SET nombre_completo = ? WHERE id_usuario = ?', [nombre, id]); },
    async actualizarClave(id, hash) { await db.run('UPDATE usuarios SET password_hash = ? WHERE id_usuario = ?', [hash, id]); },
    async registrarAcceso(id) { await db.run('UPDATE usuarios SET ultimo_acceso = CURRENT_TIMESTAMP WHERE id_usuario = ?', [id]); },
  };

  const parseReto = (f) => f && ({ ...f, casos_prueba: json(f.casos_prueba), patrones_prohibidos: json(f.patrones_prohibidos) });

  const retos = {
    async listar({ nivel, q, limite = 20, desplazamiento = 0 }) {
      const donde = ['activo = 1'];
      const params = [];
      if (nivel) { donde.push('nivel_dificultad = ?'); params.push(nivel); }
      if (q) { donde.push('(titulo LIKE ? OR enunciado LIKE ?)'); params.push(`%${q}%`, `%${q}%`); }
      const filtro = donde.join(' AND ');
      const lim = entero(limite, 20, 1, 50), off = entero(desplazamiento, 0, 0, 100000);
      const datos = await db.query(
        `SELECT id_reto, titulo, nivel_dificultad, lenguaje FROM retos WHERE ${filtro} ORDER BY id_reto LIMIT ${lim} OFFSET ${off}`, params);
      const total = Number((await db.query(`SELECT COUNT(*) AS total FROM retos WHERE ${filtro}`, params))[0].total);
      return { datos, total };
    },
    async porId(id) { return parseReto((await db.query('SELECT * FROM retos WHERE id_reto = ? AND activo = 1', [id]))[0] || null); },
    // RAG en modo libre: recupera contexto de los retos cuyas palabras clave coinciden.
    async buscarContexto(palabras, limite = 2) {
      if (!palabras.length) return [];
      const cond = palabras.map(() => '(LOWER(titulo) LIKE ? OR LOWER(contexto_rag) LIKE ?)').join(' OR ');
      const params = palabras.flatMap((p) => [`%${p}%`, `%${p}%`]);
      return db.query(
        `SELECT titulo, contexto_rag FROM retos WHERE activo = 1 AND contexto_rag IS NOT NULL AND (${cond}) ORDER BY id_reto LIMIT ${entero(limite, 2, 1, 5)}`, params);
    },
  };

  const intentos = {
    async crear({ id_usuario, id_reto, codigo_enviado, lenguaje, estado, pruebas_pasadas, pruebas_totales, detalle_ejecucion }) {
      const r = await db.run(
        `INSERT INTO intentos_solucion (id_usuario, id_reto, codigo_enviado, lenguaje, estado, pruebas_pasadas, pruebas_totales, detalle_ejecucion)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [id_usuario, id_reto, codigo_enviado, lenguaje, estado, pruebas_pasadas, pruebas_totales, detalle_ejecucion]);
      return r.insertId;
    },
    async porIdDeUsuario(id, idUsuario) {
      return (await db.query(
        `SELECT i.*, r.titulo AS titulo_reto, e.puntaje, e.retroalimentacion_ia
           FROM intentos_solucion i
           JOIN retos r ON r.id_reto = i.id_reto
           LEFT JOIN evaluaciones_progreso e ON e.id_intento = i.id_intento
          WHERE i.id_intento = ? AND i.id_usuario = ?`, [id, idUsuario]))[0] || null;
    },
    async progresoPorReto(idUsuario) {
      const filas = await db.query(
        `SELECT i.id_reto, r.titulo, COUNT(i.id_intento) AS intentos,
                MAX(e.puntaje) AS mejor_puntaje,
                MAX(CASE WHEN i.estado = 'Aprobado' THEN 1 ELSE 0 END) AS aprobado
           FROM intentos_solucion i
           JOIN retos r ON r.id_reto = i.id_reto
           LEFT JOIN evaluaciones_progreso e ON e.id_intento = i.id_intento
          WHERE i.id_usuario = ?
          GROUP BY i.id_reto, r.titulo
          ORDER BY i.id_reto`, [idUsuario]);
      return filas.map((f) => ({ id_reto: f.id_reto, titulo: f.titulo, intentos: Number(f.intentos), mejor_puntaje: f.mejor_puntaje === null ? null : Number(f.mejor_puntaje), aprobado: Number(f.aprobado) === 1 }));
    },
    async ultimos(idUsuario, limite = 5) {
      return db.query(
        `SELECT i.id_intento, i.id_reto, r.titulo, i.estado, i.pruebas_pasadas, i.pruebas_totales, i.fecha_envio
           FROM intentos_solucion i JOIN retos r ON r.id_reto = i.id_reto
          WHERE i.id_usuario = ? ORDER BY i.id_intento DESC LIMIT ${entero(limite, 5, 1, 20)}`, [idUsuario]);
    },
  };

  const interacciones = {
    async crear({ id_usuario, id_reto = null, tipo, prompt_estudiante, respuesta_ia, filtrada = false, proveedor }) {
      const r = await db.run(
        `INSERT INTO interacciones_ia (id_usuario, id_reto, tipo, prompt_estudiante, respuesta_ia, filtrada, proveedor)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [id_usuario, id_reto, tipo, prompt_estudiante, respuesta_ia, filtrada ? 1 : 0, proveedor]);
      return r.insertId;
    },
    async contar(idUsuario, idReto, tipo) {
      return Number((await db.query(
        'SELECT COUNT(*) AS n FROM interacciones_ia WHERE id_usuario = ? AND id_reto = ? AND tipo = ?', [idUsuario, idReto, tipo]))[0].n);
    },
    async totalDeUsuario(idUsuario) {
      return Number((await db.query('SELECT COUNT(*) AS n FROM interacciones_ia WHERE id_usuario = ?', [idUsuario]))[0].n);
    },
    async ultimasLibres(idUsuario, n = 4) {
      const filas = await db.query(
        `SELECT prompt_estudiante, respuesta_ia FROM interacciones_ia
          WHERE id_usuario = ? AND tipo = 'Libre' ORDER BY id_interaccion DESC LIMIT ${entero(n, 4, 1, 10)}`, [idUsuario]);
      return filas.reverse();
    },
    async listar(idUsuario, { idReto, tipo, limite = 20, desplazamiento = 0 }) {
      const donde = ['id_usuario = ?'];
      const params = [idUsuario];
      if (idReto) { donde.push('id_reto = ?'); params.push(idReto); }
      if (tipo) { donde.push('tipo = ?'); params.push(tipo); }
      const filtro = donde.join(' AND ');
      const datos = await db.query(
        `SELECT id_interaccion, id_reto, tipo, prompt_estudiante, respuesta_ia, filtrada, fecha_interaccion
           FROM interacciones_ia WHERE ${filtro}
          ORDER BY id_interaccion DESC LIMIT ${entero(limite, 20, 1, 50)} OFFSET ${entero(desplazamiento, 0, 0, 100000)}`, params);
      const total = Number((await db.query(`SELECT COUNT(*) AS n FROM interacciones_ia WHERE ${filtro}`, params))[0].n);
      return { datos: datos.map((d) => ({ ...d, filtrada: Number(d.filtrada) === 1 })), total };
    },
  };

  const evaluaciones = {
    async crear({ id_intento, puntaje, retroalimentacion_ia }) {
      const r = await db.run('INSERT INTO evaluaciones_progreso (id_intento, puntaje, retroalimentacion_ia) VALUES (?, ?, ?)', [id_intento, puntaje, retroalimentacion_ia]);
      return r.insertId;
    },
  };

  return { usuarios, retos, intentos, interacciones, evaluaciones };
}
