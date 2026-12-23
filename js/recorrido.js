/**
 * Cálculos espaciales del recorrido: casas, avance entero, cruces y condición de meta.
 */
import { CONFIG } from './config.js';

export function obtenerPosicionCasa(numeroCasa, config = CONFIG) {
  if (numeroCasa < 1 || numeroCasa > config.TOTAL_CASAS) {
    throw new Error(`Número de casa fuera de rango: ${numeroCasa}`);
  }
  return numeroCasa * config.PUNTOS_POR_CASA;
}

export function calcularAvanceEnRecorrido(puntosAvance, config = CONFIG) {
  if (!Number.isFinite(puntosAvance)) {
    throw new Error('Los puntos de avance deben ser numéricos.');
  }
  return Math.round((puntosAvance / config.PUNTOS_POR_CASA) * config.PUNTOS_POR_CASA);
}

export function encontrarSiguienteCasaAlcanzada(posActual, posObjetivo, config = CONFIG) {
  if (posObjetivo <= posActual) {
    return null;
  }

  for (let casa = 1; casa <= config.TOTAL_CASAS; casa += 1) {
    const posCasa = obtenerPosicionCasa(casa, config);
    if (posActual < posCasa && posCasa <= posObjetivo) {
      return {
        numeroCasa: casa,
        posicionCasa: posCasa
      };
    }
  }

  return null;
}

export function superaMeta(posicion, config = CONFIG) {
  return posicion > config.META_POSICION;
}

export function limitarPosicionMinima(posicion, config = CONFIG) {
  return Math.max(config.POSICION_MINIMA, Math.round(posicion));
}