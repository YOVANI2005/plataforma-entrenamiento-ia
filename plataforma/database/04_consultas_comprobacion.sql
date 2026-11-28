-- =====================================================================
-- 04_consultas_comprobacion.sql : consultas para demostrar que la base
-- de datos quedó bien construida. Ejecutar y guardar capturas como evidencia.
-- Resultado esperado indicado en cada comentario (con la semilla inicial).
-- =====================================================================
USE uniajc_ia_training;

-- Q-01 Las 5 tablas existen (esperado: 5 filas)
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'uniajc_ia_training' AND table_type = 'BASE TABLE'
ORDER BY table_name;

-- Q-02 Claves foráneas definidas (esperado: 5 filas)
SELECT constraint_name, table_name, referenced_table_name
FROM information_schema.referential_constraints
WHERE constraint_schema = 'uniajc_ia_training'
ORDER BY table_name;

-- Q-03 Índices creados (esperado: los 6 índices propios + los de PK/UNIQUE/FK)
SELECT table_name, index_name, GROUP_CONCAT(column_name ORDER BY seq_in_index) AS columnas
FROM information_schema.statistics
WHERE table_schema = 'uniajc_ia_training'
GROUP BY table_name, index_name
ORDER BY table_name, index_name;

-- Q-04 Restricciones CHECK activas (esperado: 5 filas)
SELECT constraint_name, check_clause
FROM information_schema.check_constraints
WHERE constraint_schema = 'uniajc_ia_training';

-- Q-05 Semilla de retos cargada (esperado: 6 filas)
SELECT id_reto, titulo, nivel_dificultad, funcion_objetivo,
       JSON_LENGTH(casos_prueba) AS n_casos
FROM retos ORDER BY id_reto;

-- Q-06 Ningún reto sin casos de prueba (esperado: 0)
SELECT COUNT(*) AS retos_sin_casos FROM retos WHERE JSON_LENGTH(casos_prueba) = 0;

-- Q-07 Puntajes fuera de rango (esperado: 0)
SELECT COUNT(*) AS puntajes_invalidos
FROM evaluaciones_progreso WHERE puntaje < 0 OR puntaje > 5;

-- Q-08 Regla de modo libre: id_reto NULL solo cuando tipo = 'Libre' (esperado: 0)
SELECT COUNT(*) AS interacciones_inconsistentes
FROM interacciones_ia
WHERE (tipo = 'Libre' AND id_reto IS NOT NULL)
   OR (tipo <> 'Libre' AND id_reto IS NULL);

-- Q-09 Usuarios sin consentimiento de tratamiento de datos (esperado: 0 para cuentas reales)
SELECT COUNT(*) AS sin_consentimiento FROM usuarios WHERE consentimiento_datos = 0;

-- Q-10 Progreso por estudiante usando la vista
SELECT * FROM v_progreso_estudiante;

-- Q-11 Prueba de integridad referencial: debe FALLAR con error 1452 (FK)
-- INSERT INTO intentos_solucion (id_usuario, id_reto, codigo_enviado) VALUES (999999, 1, 'x');

-- Q-12 Prueba de la restricción de puntaje: debe FALLAR con error 3819 (CHECK)
-- INSERT INTO evaluaciones_progreso (id_intento, puntaje) VALUES (1, 7.50);

-- Q-13 Permisos de la cuenta de la API (esperado: sin DELETE ni DROP)
SHOW GRANTS FOR 'tdg_api'@'localhost';
