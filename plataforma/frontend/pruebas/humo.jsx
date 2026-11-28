// Prueba de humo (SSR): cada pantalla se renderiza a HTML sin errores y contiene sus elementos clave.
import { renderToString } from 'react-dom/server';
import { resolverRuta } from '../src/App.jsx';
import Registro from '../src/paginas/Registro.jsx';
import Login from '../src/paginas/Login.jsx';
import Catalogo from '../src/paginas/Catalogo.jsx';
import Reto from '../src/paginas/Reto.jsx';
import Libre from '../src/paginas/Libre.jsx';
import Historial from '../src/paginas/Historial.jsx';
import Progreso from '../src/paginas/Progreso.jsx';
import Perfil from '../src/paginas/Perfil.jsx';
import Nav from '../src/componentes/Nav.jsx';
import AnalisisPrompt from '../src/componentes/AnalisisPrompt.jsx';
import MensajeIA from '../src/componentes/MensajeIA.jsx';

let fallos = 0;
const ok = (nombre, cond) => { console.log(`${cond ? 'OK   ' : 'FALLA'} ${nombre}`); if (!cond) fallos++; };
const html = (el) => renderToString(el).replace(/<!-- -->/g, '');

ok('P-01 Registro muestra consentimiento Ley 1581', /Ley 1581/.test(html(<Registro alIniciar={() => {}} />)) && /Crear cuenta/.test(html(<Registro alIniciar={() => {}} />)));
ok('P-02 Login muestra campos de correo y contraseña', /Contraseña/.test(html(<Login alIniciar={() => {}} />)));
ok('P-03 Catálogo muestra título y filtros', /Retos de programación/.test(html(<Catalogo />)) && /Nivel/.test(html(<Catalogo />)));
ok('P-04 Reto renderiza estado de carga', /Cargando/.test(html(<Reto id={1} />)));
ok('P-05 Modo libre muestra el chat', /Modo libre/.test(html(<Libre />)) && /Enviar/.test(html(<Libre />)));
ok('P-06 Historial muestra filtro de tipo', /Historial de interacciones/.test(html(<Historial />)));
ok('P-07 Progreso renderiza estado de carga', /Cargando/.test(html(<Progreso />)));
ok('P-08 Perfil renderiza estado de carga', /Cargando/.test(html(<Perfil />)));
ok('Nav autenticada muestra los 5 enlaces y salir', ['Retos', 'Modo libre', 'Historial', 'Mi progreso', 'Perfil', 'Cerrar sesión'].every((t) => html(<Nav sesion={{ token: 'x' }} ruta="catalogo" alSalir={() => {}} />).includes(t)));
ok('Nav sin sesión no muestra enlaces privados', !/Historial/.test(html(<Nav sesion={null} ruta="login" alSalir={() => {}} />)));
const a = html(<AnalisisPrompt analisis={{ puntaje: 3, maximo: 5, sugerencias: ['Cuenta el contexto'] }} />);
ok('Análisis de prompt muestra puntaje y sugerencias', /3 \/ 5/.test(a) && /Cuenta el contexto/.test(a));
ok('Mensaje filtrado avisa que se omitió código', /omitió/.test(html(<MensajeIA rol="ia" texto="x" filtrada />)));

// Rutas y protección de pantallas
ok('Sin sesión, cualquier ruta privada lleva a login', resolverRuta('#/progreso', false).nombre === 'login');
ok('Con sesión, login lleva al catálogo', resolverRuta('#/login', true).nombre === 'catalogo');
ok('Ruta de reto extrae el id', resolverRuta('#/retos/7', true).id === 7);
ok('Ruta desconocida cae en el catálogo', resolverRuta('#/nada', true).nombre === 'catalogo');
ok('Registro es público', resolverRuta('#/registro', false).nombre === 'registro');
process.exit(fallos ? 1 : 0);
