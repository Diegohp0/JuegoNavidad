/**
 * Reglas de inventario y aplicación de premios: Galleta, Zanahoria y Decoración navideña.
 */
import { CONFIG } from './config.js';

export function otorgarGalleta(jugador) {
  jugador.inventario.galletas += 1;
  return {
    totalGalletas: jugador.inventario.galletas
  };
}

export function otorgarZanahoria(jugador, config = CONFIG) {
  if (jugador.inventario.zanahorias >= config.MAX_ZANAHORIAS) {
    return {
      agregada: false,
      yaTeniaEscudo: true,
      totalZanahorias: jugador.inventario.zanahorias
    };
  }

  jugador.inventario.zanahorias = 1;
  return {
    agregada: true,
    yaTeniaEscudo: false,
    totalZanahorias: 1
  };
}

export function consumirGalletaParaRonda(jugador) {
  if (jugador.inventario.galletas > 0) {
    jugador.inventario.galletas -= 1;
    return true;
  }
  return false;
}

export function consumirZanahoriaContraAveria(jugador) {
  if (jugador.inventario.zanahorias > 0) {
    jugador.inventario.zanahorias -= 1;
    return true;
  }
  return false;
}