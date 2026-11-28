-- =====================================================================
-- 05_privacidad_anonimizacion.sql : conservación y anonimización (Ley 1581 de 2012)
-- Permite atender una solicitud de supresión de datos personales sin
-- perder las métricas de uso del estudiante (intentos, puntajes).
-- Ejecutar con la cuenta tdg_admin.
-- =====================================================================
USE uniajc_ia_training;

DROP PROCEDURE IF EXISTS sp_anonimizar_usuario;
DELIMITER //
CREATE PROCEDURE sp_anonimizar_usuario(IN p_id_usuario INT)
BEGIN
  UPDATE usuarios
     SET nombre_completo      = 'Usuario anonimizado',
         correo_inst          = CONCAT('anonimo_', p_id_usuario, '@anonimo.invalid'),
         password_hash        = SHA2(CONCAT(UUID(), RAND()), 256),
         consentimiento_datos = 0,
         estado               = 'Inactivo'
   WHERE id_usuario = p_id_usuario;

  -- Los prompts pueden contener datos personales escritos por el estudiante.
  UPDATE interacciones_ia
     SET prompt_estudiante = '[contenido eliminado por solicitud del titular]'
   WHERE id_usuario = p_id_usuario;
END//
DELIMITER ;

-- Ejemplo de uso:  CALL sp_anonimizar_usuario(3);
