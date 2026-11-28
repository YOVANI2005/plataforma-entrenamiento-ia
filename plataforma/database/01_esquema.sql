-- =====================================================================
-- PROYECTO : Plataforma de entrenamiento en desarrollo de software
--            asistido por IA (UNIAJC) - Trabajo de Grado I
-- ARCHIVO  : 01_esquema.sql  (versión 2 del modelo de datos)
-- MOTOR    : MySQL 8.0.16 o superior (necesita CHECK y JSON)
-- USO      : mysql -u root -p < 01_esquema.sql
-- Es idempotente: se puede ejecutar varias veces sin perder datos.
-- =====================================================================

CREATE DATABASE IF NOT EXISTS uniajc_ia_training
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE uniajc_ia_training;

-- ---------------------------------------------------------------------
-- T-01 usuarios (solo rol Estudiante)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS usuarios (
  id_usuario            INT AUTO_INCREMENT PRIMARY KEY,
  nombre_completo       VARCHAR(100)  NOT NULL,
  correo_inst           VARCHAR(100)  NOT NULL,
  password_hash         VARCHAR(255)  NOT NULL,
  consentimiento_datos  TINYINT(1)    NOT NULL DEFAULT 0,
  fecha_consentimiento  TIMESTAMP     NULL,
  estado                ENUM('Activo','Inactivo') NOT NULL DEFAULT 'Activo',
  fecha_registro        TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ultimo_acceso         TIMESTAMP     NULL,
  CONSTRAINT uq_usuarios_correo UNIQUE (correo_inst),
  CONSTRAINT ck_usuarios_correo CHECK (correo_inst LIKE '%@%'),
  CONSTRAINT ck_usuarios_consent CHECK (consentimiento_datos IN (0,1))
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- T-02 retos (catálogo de retos de programación)
-- casos_prueba: arreglo JSON [{"args":[...],"esperado":...}, ...]
-- patrones_prohibidos: arreglo JSON de expresiones regulares (puede ser NULL)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS retos (
  id_reto              INT AUTO_INCREMENT PRIMARY KEY,
  titulo               VARCHAR(150) NOT NULL,
  enunciado            TEXT         NOT NULL,
  nivel_dificultad     ENUM('Fácil','Medio','Difícil') NOT NULL DEFAULT 'Fácil',
  lenguaje             VARCHAR(30)  NOT NULL DEFAULT 'JavaScript',
  funcion_objetivo     VARCHAR(60)  NOT NULL,
  contexto_rag         TEXT         NULL,
  casos_prueba         JSON         NOT NULL,
  patrones_prohibidos  JSON         NULL,
  activo               TINYINT(1)   NOT NULL DEFAULT 1,
  fecha_creacion       TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_retos_titulo UNIQUE (titulo)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- T-03 intentos_solucion
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS intentos_solucion (
  id_intento        INT AUTO_INCREMENT PRIMARY KEY,
  id_usuario        INT          NOT NULL,
  id_reto           INT          NOT NULL,
  codigo_enviado    TEXT         NOT NULL,
  lenguaje          VARCHAR(30)  NOT NULL DEFAULT 'JavaScript',
  estado            ENUM('Aprobado','Rechazado','En Revisión') NOT NULL DEFAULT 'En Revisión',
  pruebas_pasadas   INT          NOT NULL DEFAULT 0,
  pruebas_totales   INT          NOT NULL DEFAULT 0,
  detalle_ejecucion TEXT         NULL,
  fecha_envio       TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_intentos_usuario FOREIGN KEY (id_usuario)
    REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
  CONSTRAINT fk_intentos_reto FOREIGN KEY (id_reto)
    REFERENCES retos(id_reto) ON DELETE CASCADE,
  CONSTRAINT ck_intentos_pruebas CHECK (pruebas_pasadas >= 0 AND pruebas_pasadas <= pruebas_totales)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- T-04 interacciones_ia (auditoría de prompts y respuestas)
-- id_reto es NULL solo en modo libre (tipo = 'Libre'); esa regla la
-- valida la capa de servicios y la consulta Q-08 de 05_consultas_comprobacion.sql
-- (MySQL no permite un CHECK sobre columnas que participan en una FK con CASCADE).
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS interacciones_ia (
  id_interaccion     INT AUTO_INCREMENT PRIMARY KEY,
  id_usuario         INT          NOT NULL,
  id_reto            INT          NULL,
  tipo               ENUM('Pista','Refactor','Libre','Evaluacion') NOT NULL,
  prompt_estudiante  TEXT         NOT NULL,
  respuesta_ia       TEXT         NOT NULL,
  filtrada           TINYINT(1)   NOT NULL DEFAULT 0,
  proveedor          VARCHAR(30)  NOT NULL DEFAULT 'mock',
  fecha_interaccion  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_inter_usuario FOREIGN KEY (id_usuario)
    REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
  CONSTRAINT fk_inter_reto FOREIGN KEY (id_reto)
    REFERENCES retos(id_reto) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- T-05 evaluaciones_progreso (una evaluación por intento)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS evaluaciones_progreso (
  id_evaluacion        INT AUTO_INCREMENT PRIMARY KEY,
  id_intento           INT          NOT NULL,
  puntaje              DECIMAL(4,2) NOT NULL,
  retroalimentacion_ia TEXT         NULL,
  fecha_evaluacion     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_eval_intento UNIQUE (id_intento),
  CONSTRAINT fk_eval_intento FOREIGN KEY (id_intento)
    REFERENCES intentos_solucion(id_intento) ON DELETE CASCADE,
  CONSTRAINT ck_eval_puntaje CHECK (puntaje >= 0.00 AND puntaje <= 5.00)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Índices (justificados en el diccionario de datos, sección de índices)
-- ---------------------------------------------------------------------
-- Para que el script sea idempotente se crean con un procedimiento auxiliar.
DROP PROCEDURE IF EXISTS sp_crear_indice;
DELIMITER //
CREATE PROCEDURE sp_crear_indice(IN p_tabla VARCHAR(64), IN p_indice VARCHAR(64), IN p_definicion VARCHAR(255))
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.statistics
    WHERE table_schema = DATABASE() AND table_name = p_tabla AND index_name = p_indice
  ) THEN
    SET @sql = CONCAT('CREATE ', p_definicion);
    PREPARE stmt FROM @sql;
    EXECUTE stmt;
    DEALLOCATE PREPARE stmt;
  END IF;
END//
DELIMITER ;

CALL sp_crear_indice('retos', 'idx_retos_nivel_activo',
  'INDEX idx_retos_nivel_activo ON retos (activo, nivel_dificultad)');
CALL sp_crear_indice('retos', 'ftx_retos_busqueda',
  'FULLTEXT INDEX ftx_retos_busqueda ON retos (titulo, enunciado)');
CALL sp_crear_indice('intentos_solucion', 'idx_intentos_usuario_reto',
  'INDEX idx_intentos_usuario_reto ON intentos_solucion (id_usuario, id_reto, fecha_envio)');
CALL sp_crear_indice('intentos_solucion', 'idx_intentos_reto',
  'INDEX idx_intentos_reto ON intentos_solucion (id_reto)');
CALL sp_crear_indice('interacciones_ia', 'idx_inter_usuario_reto_tipo',
  'INDEX idx_inter_usuario_reto_tipo ON interacciones_ia (id_usuario, id_reto, tipo, fecha_interaccion)');
CALL sp_crear_indice('interacciones_ia', 'idx_inter_reto',
  'INDEX idx_inter_reto ON interacciones_ia (id_reto)');

DROP PROCEDURE IF EXISTS sp_crear_indice;

-- ---------------------------------------------------------------------
-- Vista de progreso por estudiante (solo lectura)
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW v_progreso_estudiante AS
SELECT
  u.id_usuario,
  COUNT(DISTINCT i.id_reto)                                         AS retos_intentados,
  COUNT(DISTINCT CASE WHEN i.estado = 'Aprobado' THEN i.id_reto END) AS retos_aprobados,
  COUNT(i.id_intento)                                               AS total_intentos,
  ROUND(AVG(e.puntaje), 2)                                          AS puntaje_promedio
FROM usuarios u
LEFT JOIN intentos_solucion i ON i.id_usuario = u.id_usuario
LEFT JOIN evaluaciones_progreso e ON e.id_intento = i.id_intento
GROUP BY u.id_usuario;
