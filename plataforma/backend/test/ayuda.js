import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { crearDbSqlite } from '../src/infra/db/sqliteAdapter.js';
import { crearLlmMock } from '../src/infra/llm/mock.js';
import { cargarConfig } from '../src/config.js';
import { construirApp } from '../src/app.js';
import { crearServidorHttp } from '../src/http/servidorHttp.js';

const aqui = (r) => fileURLToPath(new URL(r, import.meta.url));
export const RETOS = JSON.parse(readFileSync(aqui('../../database/retos.seed.json'), 'utf8'));

export const SOLUCIONES = {
  invertirCadena: 'function invertirCadena(t){let r="";for(let i=t.length-1;i>=0;i--){r+=t[i];}return r;}',
  busquedaBinaria: 'function busquedaBinaria(a,x){let i=0,f=a.length-1;while(i<=f){const m=Math.floor((i+f)/2);if(a[m]===x)return m;if(a[m]<x)i=m+1;else f=m-1;}return -1;}',
  esPalindromo: 'function esPalindromo(t){const s=t.toLowerCase().split(" ").join("");for(let i=0,j=s.length-1;i<j;i++,j--){if(s[i]!==s[j])return false;}return true;}',
  fizzBuzz: 'function fizzBuzz(n){const r=[];for(let i=1;i<=n;i++){if(i%15===0)r.push("FizzBuzz");else if(i%3===0)r.push("Fizz");else if(i%5===0)r.push("Buzz");else r.push(String(i));}return r;}',
  primosHasta: 'function primosHasta(n){const r=[];for(let i=2;i<=n;i++){let p=true;for(let d=2;d*d<=i;d++){if(i%d===0){p=false;break;}}if(p)r.push(i);}return r;}',
  ordenarBurbuja: 'function ordenarBurbuja(a){const r=a.slice();for(let i=0;i<r.length;i++){for(let j=0;j<r.length-1-i;j++){if(r[j]>r[j+1]){const t=r[j];r[j]=r[j+1];r[j+1]=t;}}}return r;}',
};

export const configPrueba = (extra = {}) => cargarConfig({
  JWT_SECRET: 'una-clave-de-pruebas-con-mas-de-treinta-y-dos-caracteres', ...extra,
});

export async function crearEntorno({ llm = crearLlmMock(), config = configPrueba(), reloj } = {}) {
  const db = crearDbSqlite(readFileSync(aqui('./esquema.sqlite.sql'), 'utf8'));
  for (const r of RETOS) {
    await db.run(
      `INSERT INTO retos (titulo, enunciado, nivel_dificultad, lenguaje, funcion_objetivo, contexto_rag, casos_prueba, patrones_prohibidos)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [r.titulo, r.enunciado, r.nivel_dificultad, r.lenguaje, r.funcion_objetivo, r.contexto_rag, JSON.stringify(r.casos_prueba), r.patrones_prohibidos ? JSON.stringify(r.patrones_prohibidos) : null]);
  }
  const app = construirApp({ db, llm, config, reloj, log: () => {} });
  const servidor = crearServidorHttp(app.despachador);
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${servidor.address().port}`;
  async function pedir(metodo, ruta, cuerpo, token) {
    const res = await fetch(base + ruta, {
      method: metodo,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    });
    const texto = await res.text();
    return { status: res.status, cuerpo: texto ? JSON.parse(texto) : null, cabeceras: res.headers };
  }
  let n = 0;
  async function registrar(nombre = 'Estudiante Prueba') {
    n += 1;
    const correo = `est${n}@uniajc.edu.co`;
    const r = await pedir('POST', '/api/auth/registro', { nombre_completo: nombre, correo, password: 'Clave12345', consentimiento: true });
    return { correo, token: r.cuerpo.token, usuario: r.cuerpo.usuario };
  }
  return { db, app, base, pedir, registrar, config, async cerrar() { servidor.close(); await db.close(); } };
}
