/**
 * Fábrica y utilidades de estado para los jugadores.
 */

export function crearJugador({ id, nombre, color = '#d62828' }) {
  return {
    id,
    nombre,
    color,
    posicion: 0,
    puntosTotales: 0,
    puntosRonda: 0,
    inventario: {
      galletas: 0,
      zanahorias: 0
    },
    averia: {
      activa: false,
      aplicaEnRonda: null,
      anuladaPorZanahoria: false
    },
    ultimoEncuentro: null
  };
}

export function clonarJugador(jugador) {
  return {
    ...jugador,
    inventario: { ...jugador.inventario },
    averia: { ...jugador.averia },
    ultimoEncuentro: jugador.ultimoEncuentro ? { ...jugador.ultimoEncuentro } : null
  };
}

export function tieneGalletaDisponible(jugador) {
  return Boolean(jugador?.inventario?.galletas > 0);
}

export function tieneZanahoria(jugador) {
  return Boolean(jugador?.inventario?.zanahorias > 0);
}

export function tieneAveriaParaRonda(jugador, numeroRonda) {
  return Boolean(
    jugador?.averia?.activa &&
    jugador.averia.aplicaEnRonda === numeroRonda
  );
}