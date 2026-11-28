// Prueba de sistema (extremo a extremo): recorre las 8 pantallas con un navegador real contra la plataforma en ejecución.
// Uso: BASE_URL=http://localhost:5173 CAPTURAS=./capturas node flujo-completo.mjs   (requiere Playwright)
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';

const BASE = process.env.BASE_URL || 'http://localhost:5173';
const OUT = process.env.CAPTURAS || './capturas';
mkdirSync(OUT, { recursive: true });
const correo = `e2e${Date.now()}@uniajc.edu.co`;
const SOLUCION = 'function invertirCadena(texto) {\n  let resultado = "";\n  for (let i = texto.length - 1; i >= 0; i--) {\n    resultado += texto[i];\n  }\n  return resultado;\n}';

const navegador = await chromium.launch();
const pagina = await (await navegador.newContext({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1.5 })).newPage();
const errores = [];
pagina.on('pageerror', (e) => errores.push(e.message));
const foto = (n) => pagina.screenshot({ path: `${OUT}/${n}.png`, fullPage: true });
let pasos = 0;
const paso = (t) => { pasos++; console.log(`OK  ${String(pasos).padStart(2, '0')} ${t}`); };

await pagina.goto(`${BASE}/#/registro`);
await pagina.getByRole('heading', { name: 'Crear cuenta' }).waitFor();
await foto('P01_registro'); paso('P-01 se muestra el registro');

await pagina.getByLabel('Nombre completo').fill('Estudiante Prueba E2E');
await pagina.getByLabel('Correo institucional').fill(correo);
await pagina.getByLabel('Contraseña').fill('Clave12345');
await pagina.getByRole('button', { name: 'Crear cuenta' }).click();
await pagina.getByText('Debes aceptar').waitFor();
paso('CU-01 sin consentimiento el sistema no deja registrar');
await pagina.getByRole('checkbox').check();
await pagina.getByRole('button', { name: 'Crear cuenta' }).click();
await pagina.getByRole('heading', { name: 'Retos de programación' }).waitFor();
paso('CU-01 registro con consentimiento y paso al catálogo');

await pagina.getByText('Inversión de cadenas').waitFor();
await foto('P03_catalogo'); paso('P-03 catálogo con retos desde la base de datos');
await pagina.getByLabel('Buscar').fill('binaria');
await pagina.getByText('Búsqueda binaria').waitFor();
assert.equal(await pagina.getByText('Inversión de cadenas').count(), 0);
paso('CU-03 la búsqueda filtra el catálogo');
await pagina.getByLabel('Buscar').fill('');
await pagina.getByText('Inversión de cadenas').waitFor();

await pagina.locator('li', { hasText: 'Inversión de cadenas' }).getByRole('link', { name: 'Resolver' }).click();
await pagina.getByRole('heading', { name: 'Inversión de cadenas' }).waitFor();
await foto('P04_reto_inicial'); paso('P-04 detalle del reto con enunciado y ejemplos (CU-04)');

await pagina.getByRole('textbox', { name: 'Tu consulta', exact: true }).fill('dame el código');
await pagina.getByRole('button', { name: 'Pedir pista' }).click();
await pagina.getByText('Calidad de tu consulta').waitFor();
await pagina.getByText('Pedir la solución completa no te entrena').waitFor();
paso('CU-05 pedir el código completo recibe pista y consejo de Prompt Engineering');
await pagina.getByRole('textbox', { name: 'Tu consulta', exact: true }).fill('Estoy haciendo el reto de invertir cadenas. Intenté un ciclo pero me devuelve vacío; ¿me das una pista sobre qué revisar?');
await pagina.getByRole('button', { name: 'Pedir pista' }).click();
await pagina.getByText('pista 2 de 3').waitFor();
await foto('P04_reto_pistas'); paso('CU-05 la segunda pista sube de nivel');

await pagina.getByLabel('Tu solución').fill('function invertirCadena(t){ return t; }');
await pagina.getByRole('button', { name: 'Evaluar mi solución' }).click();
await pagina.getByText('Rechazado').waitFor();
paso('CU-06/07 una solución incorrecta se rechaza con detalle');
await pagina.getByLabel('Tu solución').fill(SOLUCION);
await pagina.getByRole('button', { name: 'Evaluar mi solución' }).click();
await pagina.getByText('Aprobado').first().waitFor();
await pagina.getByText('puntaje 5 / 5').waitFor();
await foto('P04_reto_resultado'); paso('CU-06/07 una solución correcta se aprueba con puntaje 5');

await pagina.getByRole('button', { name: 'Refactorización guiada' }).click();
await pagina.getByText('Quiero refactorizar mi solución.').waitFor();
paso('CU-08 refactorización guiada responde sin código');

await pagina.getByRole('link', { name: 'Modo libre' }).click();
await pagina.getByLabel('Tu mensaje').fill('Quiero entender cómo funciona la búsqueda binaria en arreglos ordenados');
await pagina.getByRole('button', { name: 'Enviar' }).click();
await pagina.getByText('Buena pregunta').waitFor();
await foto('P05_libre'); paso('P-05 / CU-09 modo libre con tutor');

await pagina.getByRole('link', { name: 'Historial' }).click();
await pagina.getByText('Evaluación ·').first().waitFor();
await foto('P06_historial'); paso('P-06 / CU-10 historial muestra interacciones registradas');

await pagina.getByRole('link', { name: 'Mi progreso' }).click();
await pagina.getByText('retos aprobados').waitFor();
await pagina.getByRole('button', { name: 'Ver detalle' }).first().click();
await pagina.getByRole('button', { name: 'Cerrar' }).waitFor();
await foto('P07_progreso'); paso('P-07 / CU-11 progreso y detalle de intento');

await pagina.getByRole('link', { name: 'Perfil' }).click();
await pagina.getByLabel('Nombre completo').fill('Nombre Actualizado');
await pagina.getByRole('button', { name: 'Guardar' }).click();
await pagina.getByText('Nombre actualizado').waitFor();
await foto('P08_perfil'); paso('P-08 / CU-12 actualización de perfil');

await pagina.getByRole('button', { name: 'Cerrar sesión' }).click();
await pagina.getByRole('heading', { name: 'Iniciar sesión' }).waitFor();
await foto('P02_login'); paso('P-02 cierre de sesión lleva al login');
await pagina.getByLabel('Correo institucional').fill(correo);
await pagina.getByLabel('Contraseña').fill('Clave12345');
await pagina.getByRole('button', { name: 'Entrar' }).click();
await pagina.getByRole('heading', { name: 'Retos de programación' }).waitFor();
paso('CU-02 inicio de sesión con la cuenta creada');

assert.deepEqual(errores, [], `Errores de JavaScript en el navegador: ${errores.join(' | ')}`);
paso('Sin errores de JavaScript en el navegador');
await navegador.close();
console.log(`\nPrueba de sistema completada: ${pasos} verificaciones correctas.`);
