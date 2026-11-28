-- =====================================================================
-- 02_seguridad_roles.sql : perfiles de acceso (principio de mínimo privilegio)
-- Ejecutar como administrador de MySQL, DESPUÉS de 01_esquema.sql.
-- IMPORTANTE: cambiar las contraseñas de ejemplo antes de usar en un
-- ambiente real y no subirlas al repositorio (usar variables de entorno).
-- =====================================================================
USE uniajc_ia_training;

-- Cuenta que usa la API (Node.js). No puede borrar datos ni cambiar el esquema.
CREATE USER IF NOT EXISTS 'tdg_api'@'localhost' IDENTIFIED BY 'CambiarEstaClave_API_2026!';
GRANT SELECT, INSERT, UPDATE ON uniajc_ia_training.usuarios            TO 'tdg_api'@'localhost';
GRANT SELECT                 ON uniajc_ia_training.retos               TO 'tdg_api'@'localhost';
GRANT SELECT, INSERT         ON uniajc_ia_training.intentos_solucion   TO 'tdg_api'@'localhost';
GRANT SELECT, INSERT         ON uniajc_ia_training.interacciones_ia    TO 'tdg_api'@'localhost';
GRANT SELECT, INSERT         ON uniajc_ia_training.evaluaciones_progreso TO 'tdg_api'@'localhost';
GRANT SELECT                 ON uniajc_ia_training.v_progreso_estudiante TO 'tdg_api'@'localhost';

-- Cuenta de solo lectura para consultas de seguimiento del equipo. No ve contraseñas.
CREATE USER IF NOT EXISTS 'tdg_lectura'@'localhost' IDENTIFIED BY 'CambiarEstaClave_LECT_2026!';
GRANT SELECT ON uniajc_ia_training.retos                 TO 'tdg_lectura'@'localhost';
GRANT SELECT ON uniajc_ia_training.intentos_solucion     TO 'tdg_lectura'@'localhost';
GRANT SELECT ON uniajc_ia_training.interacciones_ia      TO 'tdg_lectura'@'localhost';
GRANT SELECT ON uniajc_ia_training.evaluaciones_progreso TO 'tdg_lectura'@'localhost';
GRANT SELECT ON uniajc_ia_training.v_progreso_estudiante TO 'tdg_lectura'@'localhost';

-- Cuenta para migraciones y mantenimiento (no la usa la aplicación en ejecución).
CREATE USER IF NOT EXISTS 'tdg_admin'@'localhost' IDENTIFIED BY 'CambiarEstaClave_ADM_2026!';
GRANT ALL PRIVILEGES ON uniajc_ia_training.* TO 'tdg_admin'@'localhost';

FLUSH PRIVILEGES;
