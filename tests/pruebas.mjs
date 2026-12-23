import { ejecutarBateriaPruebas } from './pruebas-nucleo.js';

const resultados = ejecutarBateriaPruebas();
let fallidas = 0;

for (const res of resultados) {
  if (res.ok) {
    console.log(`✔ PASS: ${res.nombre}`);
  } else {
    fallidas += 1;
    console.error(`✘ FAIL: ${res.nombre}\n   Motivo: ${res.error}`);
  }
}

console.log(`\nResumen: ${resultados.length - fallidas}/${resultados.length} pruebas superadas.`);
if (fallidas > 0) {
  process.exit(1);
}