-- Esquema equivalente para las pruebas automáticas (SQLite en memoria).
-- NO reemplaza al script de MySQL: solo permite probar la lógica de los repositorios sin servidor MySQL.
CREATE TABLE usuarios (
  id_usuario INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre_completo TEXT NOT NULL,
  correo_inst TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  consentimiento_datos INTEGER NOT NULL DEFAULT 0,
  fecha_consentimiento TEXT NULL,
  estado TEXT NOT NULL DEFAULT 'Activo',
  fecha_registro TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ultimo_acceso TEXT NULL
);
CREATE TABLE retos (
  id_reto INTEGER PRIMARY KEY AUTOINCREMENT,
  titulo TEXT NOT NULL UNIQUE,
  enunciado TEXT NOT NULL,
  nivel_dificultad TEXT NOT NULL DEFAULT 'Fácil',
  lenguaje TEXT NOT NULL DEFAULT 'JavaScript',
  funcion_objetivo TEXT NOT NULL,
  contexto_rag TEXT NULL,
  casos_prueba TEXT NOT NULL,
  patrones_prohibidos TEXT NULL,
  activo INTEGER NOT NULL DEFAULT 1,
  fecha_creacion TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE intentos_solucion (
  id_intento INTEGER PRIMARY KEY AUTOINCREMENT,
  id_usuario INTEGER NOT NULL REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
  id_reto INTEGER NOT NULL REFERENCES retos(id_reto) ON DELETE CASCADE,
  codigo_enviado TEXT NOT NULL,
  lenguaje TEXT NOT NULL DEFAULT 'JavaScript',
  estado TEXT NOT NULL DEFAULT 'En Revisión',
  pruebas_pasadas INTEGER NOT NULL DEFAULT 0,
  pruebas_totales INTEGER NOT NULL DEFAULT 0,
  detalle_ejecucion TEXT NULL,
  fecha_envio TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (pruebas_pasadas >= 0 AND pruebas_pasadas <= pruebas_totales)
);
CREATE TABLE interacciones_ia (
  id_interaccion INTEGER PRIMARY KEY AUTOINCREMENT,
  id_usuario INTEGER NOT NULL REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
  id_reto INTEGER NULL REFERENCES retos(id_reto) ON DELETE CASCADE,
  tipo TEXT NOT NULL,
  prompt_estudiante TEXT NOT NULL,
  respuesta_ia TEXT NOT NULL,
  filtrada INTEGER NOT NULL DEFAULT 0,
  proveedor TEXT NOT NULL DEFAULT 'mock',
  fecha_interaccion TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE evaluaciones_progreso (
  id_evaluacion INTEGER PRIMARY KEY AUTOINCREMENT,
  id_intento INTEGER NOT NULL UNIQUE REFERENCES intentos_solucion(id_intento) ON DELETE CASCADE,
  puntaje REAL NOT NULL CHECK (puntaje >= 0 AND puntaje <= 5),
  retroalimentacion_ia TEXT NULL,
  fecha_evaluacion TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
