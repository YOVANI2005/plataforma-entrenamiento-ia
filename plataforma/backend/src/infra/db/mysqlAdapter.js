// C-08 · Adaptador de MySQL 8 (mysql2). Interfaz: query / run / transaction / close.
export async function crearDbMysql(cfg) {
  const mysql = await import('mysql2/promise');
  const pool = mysql.createPool({
    host: cfg.host, port: cfg.port, user: cfg.user, password: cfg.password, database: cfg.database,
    waitForConnections: true, connectionLimit: 10, charset: 'utf8mb4', dateStrings: true,
  });
  const envolver = (ejecutor) => ({
    async query(sql, params = []) { const [filas] = await ejecutor.query(sql, params); return filas; },
    async run(sql, params = []) {
      const [r] = await ejecutor.query(sql, params);
      return { insertId: r.insertId, affectedRows: r.affectedRows };
    },
  });
  return {
    ...envolver(pool),
    async transaction(fn) {
      const conexion = await pool.getConnection();
      try {
        await conexion.beginTransaction();
        const res = await fn(envolver(conexion));
        await conexion.commit();
        return res;
      } catch (e) {
        await conexion.rollback();
        throw e;
      } finally {
        conexion.release();
      }
    },
    async close() { await pool.end(); },
  };
}
