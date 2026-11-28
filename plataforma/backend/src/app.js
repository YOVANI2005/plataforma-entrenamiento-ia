// C-02 · Composición de la aplicación: conecta repositorios, servicios y rutas con sus dependencias.
import { crearRepos } from './infra/repos/index.js';
import { crearLimitador } from './infra/security/limitador.js';
import { crearEjecutor } from './infra/runner/ejecutor.js';
import { crearAuthService, crearUsuarioService, crearRetoService, crearTutorService, crearEvaluadorService, crearProgresoService } from './domain/servicios.js';
import { construirRutas } from './http/rutas.js';
import { crearDespachador } from './http/despachador.js';

export function construirApp({ db, llm, config, reloj = () => Date.now(), ejecutor, log }) {
  const repos = crearRepos(db);
  const limitadorLogin = crearLimitador({ max: config.limites.loginIntentos, ventanaMs: config.limites.loginVentanaMs, reloj });
  const limitadorIA = crearLimitador({ max: config.limites.iaPeticiones, ventanaMs: config.limites.iaVentanaMs, reloj });
  const auth = crearAuthService({ repos, config, limitador: limitadorLogin, reloj });
  const tutor = crearTutorService({ repos, llm, config, limitadorIA });
  const servicios = {
    auth,
    usuarios: crearUsuarioService({ repos }),
    retos: crearRetoService({ repos }),
    tutor,
    evaluador: crearEvaluadorService({ db, crearRepos, repos, tutor, ejecutor: ejecutor || crearEjecutor(config.ejecucion), config }),
    progreso: crearProgresoService({ repos }),
  };
  const rutas = construirRutas(servicios);
  const despachador = crearDespachador({ rutas, autenticar: (t) => auth.autenticar(t), corsOrigen: config.corsOrigen, log });
  return { despachador, rutas, servicios, repos };
}
