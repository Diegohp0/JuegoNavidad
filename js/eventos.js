/**
 * Eventos especiales: Avería y Tormenta de nieve, más el generador aleatorio de sugerencias.
 */
import { CONFIG } from './config.js';
import { consumirZanahoriaContraAveria } from './premios.js';

export const TIPOS_EVENTO_ESPECIAL = Object.freeze({
  AVERIA: 'averia',
  TORMENTA: 'tormenta'
});

export function crearEstadoEventoEspecial() {
  return {
    activo: false,
    tipo: null,
    intensidad: 0,
    preguntaTormenta: null,
    resuelto: false,
    fueCorrecta: null
  };
}

export function hayEventoOSugerenciaActiva(estadoPartida) {
  if (estadoPartida.sugerenciaEvento) {
    return true;
  }
  if (estadoPartida.eventoEspecial?.activo) {
    return true;
  }
  const jugadores = Object.values(estadoPartida.jugadores || {});
  return jugadores.some((j) => Boolean(j.averia?.activa));
}

export function intentarGenerarSugerencia(
  estadoPartida,
  {
    rng = Math.random,
    probabilidad = CONFIG.PROBABILIDAD_SUGERENCIA_EVENTO,
    forzar = false,
    tipoForzado = null
  } = {}
) {
  if (estadoPartida.meta?.estado !== 'en_curso') {
    return null;
  }
  if (hayEventoOSugerenciaActiva(estadoPartida)) {
    return null;
  }

  if (!forzar && rng() >= probabilidad) {
    return null;
  }

  const tipo = tipoForzado || (rng() < 0.5
    ? TIPOS_EVENTO_ESPECIAL.AVERIA
    : TIPOS_EVENTO_ESPECIAL.TORMENTA);

  return {
    id: `sug_${Date.now()}_${Math.floor(rng() * 10000)}`,
    tipo,
    creadaEn: Date.now()
  };
}

export function aplicarAveriaAJugador(jugador, numeroRonda) {
  const anulada = consumirZanahoriaContraAveria(jugador);

  if (anulada) {
    jugador.averia = {
      activa: false,
      aplicaEnRonda: null,
      anuladaPorZanahoria: true
    };
    return {
      aplicada: false,
      anuladaPorZanahoria: true,
      jugadorId: jugador.id,
      ronda: numeroRonda
    };
  }

  jugador.averia = {
    activa: true,
    aplicaEnRonda: numeroRonda,
    anuladaPorZanahoria: false
  };

  return {
    aplicada: true,
    anuladaPorZanahoria: false,
    jugadorId: jugador.id,
    ronda: numeroRonda
  };
}

export function calcularRetrocesoTormenta(intensidad, config = CONFIG) {
  const valor = Number(intensidad);
  if (!Number.isFinite(valor) || valor < 0 || valor > 1) {
    throw new Error('La intensidad de la tormenta debe ser un número entre 0 y 1.');
  }
  return Math.round(config.MAX_PENALIZACION_TORMENTA * valor);
}

export class ProgramadorSugerencias {
  constructor(callbackEvaluacion, intervaloMs = CONFIG.INTERVALO_SUGERENCIA_EVENTO_MS) {
    this.callbackEvaluacion = callbackEvaluacion;
    this.intervaloMs = intervaloMs;
    this._timerId = null;
  }

  iniciar() {
    this.detener();
    this._timerId = setInterval(() => {
      this.callbackEvaluacion();
    }, this.intervaloMs);
  }

  detener() {
    if (this._timerId !== null) {
      clearInterval(this._timerId);
      this._timerId = null;
    }
  }
}