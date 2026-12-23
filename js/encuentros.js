/**
 * Resolución aleatoria e independiente de encuentros al llegar a cualquier casa.
 * Las casas NO tienen eventos ni premios fijos asignados.
 */
import { CONFIG } from './config.js';

export const TIPOS_ENCUENTRO = Object.freeze({
  NADA: 'nada',
  GALLETA: 'galleta',
  ZANAHORIA: 'zanahoria',
  DECORACION: 'decoracion',
  LUCES: 'luces'
});

export function sortearResultadoCasa(probabilidades = CONFIG.PROBABILIDADES_CASA, rng = Math.random) {
  const entradas = Object.entries(probabilidades).filter(([, peso]) => peso > 0);
  const totalPeso = entradas.reduce((acum, [, peso]) => acum + peso, 0);

  if (totalPeso <= 0) {
    return TIPOS_ENCUENTRO.NADA;
  }

  const tirada = rng() * totalPeso;
  let acumulado = 0;

  for (const [tipo, peso] of entradas) {
    acumulado += peso;
    if (tirada < acumulado) {
      return tipo;
    }
  }

  return entradas[entradas.length - 1][0];
}