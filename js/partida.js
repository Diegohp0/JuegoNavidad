/**
 * Motor central de la partida (ejecutado exclusivamente en el dispositivo del moderador).
 * Orquesta rondas, puntuaciones, movimientos enteros, encuentros en casas, premios, eventos y victoria.
 */
import { CONFIG } from './config.js';
import {
  crearJugador,
  clonarJugador,
  tieneAveriaParaRonda
} from './jugador.js';
import {
  BANCO_PREGUNTAS_DEFECTO,
  validarBancoPreguntasJSON,
  crearEstadoRonda,
  revelarRespuestaEnRonda,
  registrarErrorEnRonda
} from './preguntas.js';
import {
  calcularAvanceEnRecorrido,
  encontrarSiguienteCasaAlcanzada,
  superaMeta,
  limitarPosicionMinima
} from './recorrido.js';
import {
  TIPOS_ENCUENTRO,
  sortearResultadoCasa
} from './encuentros.js';
import {
  otorgarGalleta,
  otorgarZanahoria,
  consumirGalletaParaRonda
} from './premios.js';
import {
  TIPOS_EVENTO_ESPECIAL,
  crearEstadoEventoEspecial,
  hayEventoOSugerenciaActiva,
  intentarGenerarSugerencia,
  aplicarAveriaAJugador,
  calcularRetrocesoTormenta,
  ProgramadorSugerencias
} from './eventos.js';

// Cambia este número (1, 2, 3...) para iniciar o reiniciar directamente en la pregunta n
const PREGUNTA_INICIAL = 1;

export class MotorPartida {
  constructor({
    config = CONFIG,
    bancoPreguntas = BANCO_PREGUNTAS_DEFECTO,
    rng = Math.random,
    onCambioEstado = null
  } = {}) {
    this.config = config;
    this.rng = rng;
    this.onCambioEstado = onCambioEstado;

    this.bancoPreguntas = validarBancoPreguntasJSON(bancoPreguntas);
    this._indicePreguntaNormal = Math.max(0, PREGUNTA_INICIAL - 1);
    this._indicePreguntaTormenta = 0;
    this._secuenciaEvento = 0;

    this.estado = this._crearEstadoInicial();
    this.programadorEventos = new ProgramadorSugerencias(
      () => this.evaluarSugerenciaPeriodica(),
      this.config.INTERVALO_SUGERENCIA_EVENTO_MS
    );
  }

  _crearEstadoInicial() {
    const jugadores = {};
    for (const base of this.config.JUGADORES_BASE) {
      jugadores[base.id] = crearJugador(base);
    }

    return {
      meta: {
        version: 1,
        estado: 'en_curso',
        numeroRonda: 1,
        turnoJugadorId: this.config.JUGADORES_BASE[0].id,
        ganadorId: null,
        actualizadoEn: Date.now()
      },
      config: {
        puntosPorCasa: this.config.PUNTOS_POR_CASA,
        totalCasas: this.config.TOTAL_CASAS,
        metaPosicion: this.config.META_POSICION,
        maxErroresTurno: this.config.MAX_ERRORES_TURNO
      },
      rondaActual: crearEstadoRonda(this._obtenerSiguientePreguntaNormal()),
      jugadores,
      eventoEspecial: crearEstadoEventoEspecial(),
      sugerenciaEvento: null,
      registroEventos: {}
    };
  }

  _obtenerSiguientePreguntaNormal() {
    const lista = this.bancoPreguntas.preguntasNormales;
    const pregunta = lista[this._indicePreguntaNormal % lista.length];
    this._indicePreguntaNormal += 1;
    return pregunta;
  }

  _obtenerSiguientePreguntaTormenta() {
    const lista = this.bancoPreguntas.preguntasTormenta;
    const pregunta = lista[this._indicePreguntaTormenta % lista.length];
    this._indicePreguntaTormenta += 1;
    return pregunta;
  }

  _registrarEvento(tipo, payload = {}) {
    this._secuenciaEvento += 1;
    const id = `evt_${this._secuenciaEvento}_${Date.now()}_${Math.floor(this.rng() * 1000)}`;

    this.estado.registroEventos[id] = {
      id,
      secuencia: this._secuenciaEvento,
      tipo,
      creadoEn: Date.now(),
      ...payload
    };

    const entradas = Object.values(this.estado.registroEventos)
      .sort((a, b) => a.secuencia - b.secuencia);

    if (entradas.length > this.config.MAX_EVENTOS_HISTORIAL) {
      const sobrantes = entradas.length - this.config.MAX_EVENTOS_HISTORIAL;
      for (let i = 0; i < sobrantes; i += 1) {
        delete this.estado.registroEventos[entradas[i].id];
      }
    }

    return this.estado.registroEventos[id];
  }

  _notificarCambio({ publicar = true } = {}) {
    this.estado.meta.version += 1;
    this.estado.meta.actualizadoEn = Date.now();
    if (publicar && typeof this.onCambioEstado === 'function') {
      this.onCambioEstado(this.exportarEstadoCompartido(), { soloLocal: false });
    }
  }

  _asegurarPartidaEnCurso() {
    if (this.estado.meta.estado !== 'en_curso') {
      throw new Error('La partida ya ha finalizado.');
    }
  }

  _asegurarSinTormentaActiva() {
    if (
      this.estado.eventoEspecial.activo &&
      this.estado.eventoEspecial.tipo === TIPOS_EVENTO_ESPECIAL.TORMENTA
    ) {
      throw new Error('Hay una tormenta de nieve activa; debe resolverse antes de continuar la ronda.');
    }
  }

  exportarEstadoCompartido() {
    const jugadoresClon = {};
    for (const [id, j] of Object.entries(this.estado.jugadores)) {
      jugadoresClon[id] = clonarJugador(j);
    }

    return {
      meta: { ...this.estado.meta },
      config: { ...this.estado.config },
      rondaActual: {
        ...this.estado.rondaActual,
        respuestas: (this.estado.rondaActual.respuestas || []).map((r) => ({ ...r })),
        errores: { ...(this.estado.rondaActual.errores || { j1: 0, j2: 0 }) }
      },
      jugadores: jugadoresClon,
      eventoEspecial: {
        ...this.estado.eventoEspecial,
        preguntaTormenta: this.estado.eventoEspecial.preguntaTormenta
          ? { ...this.estado.eventoEspecial.preguntaTormenta }
          : null
      },
      registroEventos: { ...(this.estado.registroEventos || {}) }
    };
  }

  exportarEstadoModerador() {
    return {
      ...this.exportarEstadoCompartido(),
      sugerenciaEvento: this.estado.sugerenciaEvento
        ? { ...this.estado.sugerenciaEvento }
        : null,
      bancoPreguntas: {
        totalNormales: this.bancoPreguntas.preguntasNormales.length,
        totalTormenta: this.bancoPreguntas.preguntasTormenta.length,
        preguntasNormales: this.bancoPreguntas.preguntasNormales
      }
    };
  }

  restaurarDesdeEstado(estadoExterno) {
    if (!estadoExterno || !estadoExterno.meta || !estadoExterno.jugadores) {
      throw new Error('El estado proporcionado no es válido para restaurar la partida.');
    }

    const jugadoresRestaurados = {};
    for (const [id, j] of Object.entries(estadoExterno.jugadores)) {
      jugadoresRestaurados[id] = clonarJugador(j);
    }

    const eventos = Object.values(estadoExterno.registroEventos || {});
    const maxSecuencia = eventos.reduce((max, e) => Math.max(max, e.secuencia || 0), 0);
    this._secuenciaEvento = maxSecuencia;

    const preguntaActualId = estadoExterno.rondaActual?.preguntaId;
    const idxPreg = this.bancoPreguntas.preguntasNormales.findIndex((p) => p.id === preguntaActualId);
    if (idxPreg >= 0) {
      this._indicePreguntaNormal = idxPreg + 1;
    } else {
      this._indicePreguntaNormal = estadoExterno.meta.numeroRonda || 1;
    }

    this.estado = {
      meta: { ...estadoExterno.meta },
      config: { ...estadoExterno.config },
      rondaActual: {
        ...estadoExterno.rondaActual,
        respuestas: (estadoExterno.rondaActual?.respuestas || []).map((r) => ({ ...r })),
        errores: { ...(estadoExterno.rondaActual?.errores || { j1: 0, j2: 0 }) }
      },
      jugadores: jugadoresRestaurados,
      eventoEspecial: estadoExterno.eventoEspecial
        ? {
            ...estadoExterno.eventoEspecial,
            preguntaTormenta: estadoExterno.eventoEspecial.preguntaTormenta
              ? { ...estadoExterno.eventoEspecial.preguntaTormenta }
              : null
          }
        : crearEstadoEventoEspecial(),
      sugerenciaEvento: null,
      registroEventos: { ...(estadoExterno.registroEventos || {}) }
    };
  }

  reiniciarPartida() {
    this._indicePreguntaNormal = Math.max(0, PREGUNTA_INICIAL - 1);
    this._indicePreguntaTormenta = 0;
    this._secuenciaEvento = 0;
    this.estado = this._crearEstadoInicial();
    this._registrarEvento('partida_iniciada', {
      numeroRonda: 1,
      turnoJugadorId: this.estado.meta.turnoJugadorId
    });
    this._notificarCambio();
  }

  actualizarNombresJugadores(nombreJ1, nombreJ2) {
    const n1 = String(nombreJ1 || '').trim();
    const n2 = String(nombreJ2 || '').trim();
    if (n1 && this.estado.jugadores.j1) {
      this.estado.jugadores.j1.nombre = n1;
    }
    if (n2 && this.estado.jugadores.j2) {
      this.estado.jugadores.j2.nombre = n2;
    }
    this._notificarCambio();
  }

  iniciarProgramadorEventos() {
    this.programadorEventos.iniciar();
  }

  detenerProgramadorEventos() {
    this.programadorEventos.detener();
  }

  cargarBancoPreguntas(datosJSON, { cargarPreguntaActual = false } = {}) {
    const validado = validarBancoPreguntasJSON(datosJSON);
    this.bancoPreguntas = validado;
    this._indicePreguntaNormal = Math.max(0, PREGUNTA_INICIAL - 1);
    this._indicePreguntaTormenta = 0;

    if (cargarPreguntaActual) {
      this.estado.rondaActual = crearEstadoRonda(this._obtenerSiguientePreguntaNormal());
      this.estado.jugadores[this.estado.meta.turnoJugadorId].puntosRonda = 0;
      this._notificarCambio();
    }

    return {
      totalNormales: validado.preguntasNormales.length,
      totalTormenta: validado.preguntasTormenta.length
    };
  }

  seleccionarPreguntaPorId(preguntaId) {
    this._asegurarPartidaEnCurso();
    this._asegurarSinTormentaActiva();

    const indice = this.bancoPreguntas.preguntasNormales.findIndex((p) => p.id === preguntaId);
    if (indice === -1) {
      throw new Error(`No se encontró la pregunta con id "${preguntaId}".`);
    }

    const encontrada = this.bancoPreguntas.preguntasNormales[indice];
    this._indicePreguntaNormal = indice + 1;

    this.estado.rondaActual = crearEstadoRonda(encontrada);
    this.estado.jugadores[this.estado.meta.turnoJugadorId].puntosRonda = 0;
    this._registrarEvento('pregunta_cargada', {
      numeroRonda: this.estado.meta.numeroRonda,
      preguntaId: encontrada.id
    });
    this._notificarCambio();
  }

  revelarRespuesta(respuestaId, { permitirSinPuntuar = false } = {}) {
    this._asegurarPartidaEnCurso();
    this._asegurarSinTormentaActiva();

    const jugadorId = this.estado.meta.turnoJugadorId;
    const jugador = this.estado.jugadores[jugadorId];

    const { puntosObtenidos, respuesta } = revelarRespuestaEnRonda(
      this.estado.rondaActual,
      respuestaId,
      jugadorId,
      { permitirSinPuntuar }
    );

    if (puntosObtenidos > 0) {
      jugador.puntosRonda += puntosObtenidos;
    }

    this._registrarEvento('respuesta_revelada', {
      numeroRonda: this.estado.meta.numeroRonda,
      jugadorId,
      respuestaId: respuesta.id,
      puntos: puntosObtenidos
    });

    this._notificarCambio();
    return { puntosObtenidos, respuesta };
  }

  registrarError() {
    this._asegurarPartidaEnCurso();
    this._asegurarSinTormentaActiva();

    const jugadorId = this.estado.meta.turnoJugadorId;
    const resultado = registrarErrorEnRonda(
      this.estado.rondaActual,
      jugadorId,
      this.config.MAX_ERRORES_TURNO
    );

    this._registrarEvento('error_registrado', {
      numeroRonda: this.estado.meta.numeroRonda,
      jugadorId,
      errores: resultado.errores,
      turnoFinalizado: resultado.turnoFinalizado
    });

    if (resultado.turnoFinalizado && this.config.AUTO_CERRAR_RONDA_TRES_ERRORES) {
      return this.cerrarRonda();
    }

    this._notificarCambio();
    return resultado;
  }

  cerrarRonda({ siguientePreguntaId = null } = {}) {
    this._asegurarPartidaEnCurso();
    this._asegurarSinTormentaActiva();

    const numeroRonda = this.estado.meta.numeroRonda;
    const jugadorId = this.estado.meta.turnoJugadorId;
    const jugador = this.estado.jugadores[jugadorId];

    const puntosBase = jugador.puntosRonda;
    const usoGalleta = puntosBase > 0 ? consumirGalletaParaRonda(jugador) : false;
    const sufrioAveria = tieneAveriaParaRonda(jugador, numeroRonda);

    if (sufrioAveria) {
      jugador.averia = {
        activa: false,
        aplicaEnRonda: null,
        anuladaPorZanahoria: false
      };
    }

    let multiplicador = 1;
    if (usoGalleta) multiplicador *= 2;
    if (sufrioAveria) multiplicador *= 0.5;

    const puntosAvance = Math.round(puntosBase * multiplicador);
    jugador.puntosTotales += puntosBase;
    jugador.puntosRonda = 0;
    this.estado.rondaActual.abierta = false;

    this._registrarEvento('ronda_cerrada', {
      numeroRonda,
      jugadorId,
      puntosBase,
      usoGalleta,
      sufrioAveria,
      puntosAvance
    });

    const resultadoMovimiento = this._aplicarAvanceConEncuentros(jugadorId, puntosAvance);

    if (!resultadoMovimiento.gano) {
      const ids = this.config.JUGADORES_BASE.map((j) => j.id);
      const siguienteJugadorId = ids.find((id) => id !== jugadorId) || ids[0];

      this.estado.meta.numeroRonda = numeroRonda + 1;
      this.estado.meta.turnoJugadorId = siguienteJugadorId;

      const siguientePregunta = siguientePreguntaId
        ? this.bancoPreguntas.preguntasNormales.find((p) => p.id === siguientePreguntaId)
        : this._obtenerSiguientePreguntaNormal();

      this.estado.rondaActual = crearEstadoRonda(
        siguientePregunta || this._obtenerSiguientePreguntaNormal()
      );
    }

    this._notificarCambio();

    return {
      jugadorId,
      puntosBase,
      usoGalleta,
      sufrioAveria,
      puntosAvance,
      ...resultadoMovimiento
    };
  }

  _aplicarAvanceConEncuentros(jugadorId, puntosAvanceInicial) {
    const jugador = this.estado.jugadores[jugadorId];
    let posActual = Math.round(jugador.posicion);
    let restante = calcularAvanceEnRecorrido(puntosAvanceInicial, this.config);
    const encuentrosResueltos = [];

    if (restante <= 0) {
      return {
        posicionFinal: posActual,
        encuentrosResueltos,
        gano: false
      };
    }

    while (restante > 0) {
      const posObjetivo = posActual + restante;
      const siguienteCasa = encontrarSiguienteCasaAlcanzada(posActual, posObjetivo, this.config);

      if (!siguienteCasa) {
        this._registrarEvento('movimiento', {
          jugadorId,
          desde: posActual,
          hasta: posObjetivo,
          motivo: 'avance'
        });
        posActual = posObjetivo;
        restante = 0;
        break;
      }

      this._registrarEvento('movimiento', {
        jugadorId,
        desde: posActual,
        hasta: siguienteCasa.posicionCasa,
        motivo: 'llegada_casa',
        casa: siguienteCasa.numeroCasa
      });

      restante = posObjetivo - siguienteCasa.posicionCasa;
      posActual = siguienteCasa.posicionCasa;

      const resultado = sortearResultadoCasa(this.config.PROBABILIDADES_CASA, this.rng);
      let posDespuesEncuentro = posActual;

      if (resultado === TIPOS_ENCUENTRO.GALLETA) {
        otorgarGalleta(jugador);
      } else if (resultado === TIPOS_ENCUENTRO.ZANAHORIA) {
        otorgarZanahoria(jugador, this.config);
      } else if (resultado === TIPOS_ENCUENTRO.DECORACION) {
        restante += this.config.BONUS_DECORACION;
      } else if (resultado === TIPOS_ENCUENTRO.LUCES) {
        posDespuesEncuentro = limitarPosicionMinima(
          siguienteCasa.posicionCasa - this.config.RETROCESO_LUCES,
          this.config
        );
        restante = 0;
      }

      const evtEncuentro = this._registrarEvento('encuentro_casa', {
        jugadorId,
        casa: siguienteCasa.numeroCasa,
        resultado,
        posicionAntes: posActual,
        posicionDespues: posDespuesEncuentro
      });

      if (resultado === TIPOS_ENCUENTRO.LUCES) {
        this._registrarEvento('movimiento', {
          jugadorId,
          desde: posActual,
          hasta: posDespuesEncuentro,
          motivo: 'luces_encendidas',
          casa: siguienteCasa.numeroCasa
        });
      }

      posActual = posDespuesEncuentro;

      const registroEncuentro = {
        casa: siguienteCasa.numeroCasa,
        tipo: resultado,
        eventoId: evtEncuentro.id,
        posicionResultante: posActual
      };
      jugador.ultimoEncuentro = registroEncuentro;
      encuentrosResueltos.push(registroEncuentro);

      if (resultado === TIPOS_ENCUENTRO.LUCES) {
        break;
      }
    }

    jugador.posicion = Math.round(posActual);

    const gano = superaMeta(jugador.posicion, this.config);
    if (gano) {
      this.estado.meta.estado = 'finalizada';
      this.estado.meta.ganadorId = jugadorId;
      this.estado.sugerenciaEvento = null;
      this._registrarEvento('victoria', {
        ganadorId: jugadorId,
        posicionFinal: jugador.posicion
      });
    }

    return {
      posicionFinal: jugador.posicion,
      encuentrosResueltos,
      gano
    };
  }

  evaluarSugerenciaPeriodica({ forzar = false, tipoForzado = null } = {}) {
    const sugerencia = intentarGenerarSugerencia(this.estado, {
      rng: this.rng,
      probabilidad: this.config.PROBABILIDAD_SUGERENCIA_EVENTO,
      forzar,
      tipoForzado
    });

    if (!sugerencia) {
      return null;
    }

    this.estado.sugerenciaEvento = sugerencia;
    if (typeof this.onCambioEstado === 'function') {
      this.onCambioEstado(this.exportarEstadoCompartido(), { soloLocal: true });
    }
    return sugerencia;
  }

  rechazarSugerenciaEvento() {
    if (!this.estado.sugerenciaEvento) {
      return false;
    }
    this.estado.sugerenciaEvento = null;
    if (typeof this.onCambioEstado === 'function') {
      this.onCambioEstado(this.exportarEstadoCompartido(), { soloLocal: true });
    }
    return true;
  }

  aceptarSugerenciaEvento({ intensidad = this.config.INTENSIDAD_TORMENTA_DEFECTO } = {}) {
    this._asegurarPartidaEnCurso();

    const sugerencia = this.estado.sugerenciaEvento;
    if (!sugerencia) {
      throw new Error('No hay ninguna sugerencia de evento pendiente por aceptar.');
    }

    this.estado.sugerenciaEvento = null;

    if (sugerencia.tipo === TIPOS_EVENTO_ESPECIAL.AVERIA) {
      const jugador = this.estado.jugadores[this.estado.meta.turnoJugadorId];
      const resultado = aplicarAveriaAJugador(jugador, this.estado.meta.numeroRonda);

      this._registrarEvento('evento_averia', resultado);
      this._notificarCambio();
      return { tipo: TIPOS_EVENTO_ESPECIAL.AVERIA, ...resultado };
    }

    if (sugerencia.tipo === TIPOS_EVENTO_ESPECIAL.TORMENTA) {
      const retrocesoPotencial = calcularRetrocesoTormenta(intensidad, this.config);
      const pregunta = this._obtenerSiguientePreguntaTormenta();

      this.estado.eventoEspecial = {
        activo: true,
        tipo: TIPOS_EVENTO_ESPECIAL.TORMENTA,
        intensidad: Number(intensidad),
        preguntaTormenta: { ...pregunta },
        resuelto: false,
        fueCorrecta: null
      };

      this._registrarEvento('evento_tormenta_inicio', {
        intensidad: Number(intensidad),
        retrocesoPotencial,
        preguntaId: pregunta.id
      });

      this._notificarCambio();
      return {
        tipo: TIPOS_EVENTO_ESPECIAL.TORMENTA,
        intensidad: Number(intensidad),
        preguntaTormenta: pregunta
      };
    }

    throw new Error(`Tipo de evento desconocido: ${sugerencia.tipo}`);
  }

  resolverTormenta(fueCorrecta) {
    this._asegurarPartidaEnCurso();

    const evento = this.estado.eventoEspecial;
    if (!evento.activo || evento.tipo !== TIPOS_EVENTO_ESPECIAL.TORMENTA) {
      throw new Error('No hay ninguna tormenta de nieve activa para resolver.');
    }

    const retroceso = fueCorrecta
      ? 0
      : calcularRetrocesoTormenta(evento.intensidad, this.config);

    if (!fueCorrecta && retroceso > 0) {
      for (const jugador of Object.values(this.estado.jugadores)) {
        const posAnterior = jugador.posicion;
        const posNueva = limitarPosicionMinima(posAnterior - retroceso, this.config);
        jugador.posicion = posNueva;

        if (posNueva !== posAnterior) {
          this._registrarEvento('movimiento', {
            jugadorId: jugador.id,
            desde: posAnterior,
            hasta: posNueva,
            motivo: 'tormenta'
          });
        }
      }
    }

    this._registrarEvento('evento_tormenta_fin', {
      fueCorrecta: Boolean(fueCorrecta),
      intensidad: evento.intensidad,
      retrocesoAplicado: retroceso
    });

    this.estado.eventoEspecial = crearEstadoEventoEspecial();
    this._notificarCambio();

    return {
      fueCorrecta: Boolean(fueCorrecta),
      retrocesoAplicado: retroceso
    };
  }

  puedeGenerarEvento() {
    return !hayEventoOSugerenciaActiva(this.estado) && this.estado.meta.estado === 'en_curso';
  }
}
