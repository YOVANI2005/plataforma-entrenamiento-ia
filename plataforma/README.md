# Plataforma de entrenamiento en desarrollo de software asistido por IA

Trabajo de Grado I · Ingeniería de Sistemas · UNIAJC (Cali).
Autores: Diego Alexander Cuero Castillo y Cesar Yovany Rua Quiñones.

Repositorio mantenido por Cesar Yovany Rua Quiñones y Diego Alexander Cuero Castillo.

El estudiante resuelve retos de programación con un tutor de IA que lo guía (pistas escalonadas, análisis de su consulta, refactorización guiada y modo libre con contexto) pero no le entrega el código. La solución se evalúa con casos de prueba en un entorno aislado.

Diego Alexander Cuero Castillo – Responsable de actividades relacionadas con la base de datos, pruebas funcionales y validación del funcionamiento de la plataforma de entrenamiento con inteligencia artificial.
## Qué trae cada carpeta

| Carpeta | Contenido |
|---|---|
| `backend/` | API REST en Node.js (Express como capa delgada sobre un despachador propio), servicios, tutor de IA, evaluador de código y pruebas |
| `frontend/` | Aplicación React con 8 pantallas (Vite) y prueba de humo |
| `database/` | Scripts de MySQL 8: `01_esquema`, `02_seguridad_roles`, `03_seed_retos` (generado), `04_consultas_comprobacion`, `05_privacidad_anonimizacion` |
| `pruebas-e2e/` | Recorrido completo en el navegador con Playwright |

## Requisitos

- Node.js 22.13 o superior
- MySQL 8.0.16 o superior (necesita CHECK y JSON)

## Puesta en marcha

1. Base de datos (como administrador de MySQL):
   ```
   mysql -u root -p < database/01_esquema.sql
   mysql -u root -p < database/02_seguridad_roles.sql   # cambie antes las contraseñas de ejemplo
   cd backend && npm install && npm run seed:sql         # genera database/03_seed_retos.sql
   mysql -u root -p < ../database/03_seed_retos.sql
   mysql -u root -p < ../database/05_privacidad_anonimizacion.sql
   ```
2. Variables de entorno: copie `backend/.env.example` a `backend/.env` y complete `JWT_SECRET` (mínimo 32 caracteres) y las claves de base de datos. Con `LLM_PROVIDER=mock` el tutor responde sin clave (útil para demostración). Para un modelo real use `LLM_PROVIDER=openai_compat` con `LLM_API_KEY`, `LLM_BASE_URL` y `LLM_MODEL`.
3. API: `cd backend && npm start` (puerto 3000).
4. Interfaz: `cd frontend && npm install && npm run dev` (puerto 5173, redirige `/api` al 3000).
5. Consultas de comprobación: ejecute `database/04_consultas_comprobacion.sql` y guarde capturas.

## Pruebas

```
cd backend  && npm test            # 54 pruebas (API, seguridad, evaluador, tutor, cliente de IA)
cd frontend && npm test            # 17 comprobaciones de interfaz
node pruebas-e2e/flujo-completo.mjs   # 18 pasos en el navegador (BASE_URL=http://localhost:5173)
```

Las pruebas del backend usan SQLite en memoria con un esquema equivalente (`backend/test/esquema.sqlite.sql`) y un proveedor de IA simulado, por lo que no necesitan MySQL ni claves.

## Lo que todavía no está verificado

- Los scripts de `database/` no se ejecutaron en un servidor MySQL real.
- El arranque de `backend/src/server.js` con Express y `mysql2` no se ejecutó en el entorno de construcción.
- El tutor se probó con el proveedor simulado y con un servidor falso compatible con OpenAI, no con un modelo real.
- Falta medir rendimiento y hacer el piloto de usabilidad con estudiantes.

El detalle y las tareas para cerrarlo están en el documento del trabajo (apartados 4.5 y 4.7).
