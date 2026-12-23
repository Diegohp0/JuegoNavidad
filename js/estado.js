/**
 * Gestor de sincronización de estado en dispositivos clientes (participantes).
 * Mantiene estadoAnterior, estadoActual, detección de primera conexión y deduplicación por IDs únicos.
 */

function clonarProfundo(valor) {
  if (valor === null || valor === undefined) return valor;
  if (typeof structuredClone === 'function') {
    return structuredClone(valor);
  }
  return JSON.parse(JSON.stringify(valor));
}

export class GestorEstadoCliente {
  constructor() {
    this.reiniciar();
  }

  reiniciar() {
    this.estadoActual = null;
    this.estadoAnterior = null;
    this.esPrimeraConexion = true;
    this.ultimaVersionProcesada = 0;
    this.idsEventosProcesados = new Set();
  }

  procesarSnapshot(nuevoEstado) {
    if (!nuevoEstado || !nuevoEstado.meta || !nuevoEstado.jugadores) {
      return {
        vacio: true,
        esInicial: false,
        ignorado: false,
        estadoActual: null,
        estadoAnterior: null,
        eventosNuevos: [],
        cambios: null
      };
    }

    const versionNueva = Number(nuevoEstado.meta.version || 0);
    const todosEventosOrdenados = Object.values(nuevoEstado.registroEventos || {})
      .filter((e) => e && e.id)
      .sort((a, b) => (a.secuencia || 0) - (b.secuencia || 0));

    if (this.esPrimeraConexion) {
      this.estadoAnterior = null;
      this.estadoActual = clonarProfundo(nuevoEstado);
      this.ultimaVersionProcesada = versionNueva;
      for (const evt of todosEventosOrdenados) {
        this.idsEventosProcesados.add(evt.id);
      }
      this.esPrimeraConexion = false;

      return {
        vacio: false,
        esInicial: true,
        ignorado: false,
        estadoActual: this.estadoActual,
        estadoAnterior: null,
        eventosNuevos: [],
        cambios: null
      };
    }

    const eventosNoVistosBruto = todosEventosOrdenados.filter(
      (e) => !this.idsEventosProcesados.has(e.id)
    );
    const huboReinicio =
      versionNueva < this.ultimaVersionProcesada ||
      eventosNoVistosBruto.some((e) => e.tipo === 'partida_iniciada');

    if (huboReinicio) {
      this.idsEventosProcesados.clear();
    } else if (versionNueva === this.ultimaVersionProcesada && eventosNoVistosBruto.length === 0) {
      return {
        vacio: false,
        esInicial: false,
        ignorado: true,
        estadoActual: this.estadoActual,
        estadoAnterior: this.estadoAnterior,
        eventosNuevos: [],
        cambios: null
      };
    }

    const eventosNuevos = huboReinicio ? todosEventosOrdenados : eventosNoVistosBruto;
    for (const evt of eventosNuevos) {
      this.idsEventosProcesados.add(evt.id);
    }

    if (this.idsEventosProcesados.size > 400) {
      const recientes = new Set(todosEventosOrdenados.map((e) => e.id));
      this.idsEventosProcesados = recientes;
    }

    this.estadoAnterior = this.estadoActual;
    this.estadoActual = clonarProfundo(nuevoEstado);
    this.ultimaVersionProcesada = versionNueva;

    const cambios = this._compararEstados(this.estadoAnterior, this.estadoActual);

    return {
      vacio: false,
      esInicial: false,
      ignorado: false,
      huboReinicio,
      estadoActual: this.estadoActual,
      estadoAnterior: this.estadoAnterior,
      eventosNuevos,
      cambios
    };
  }

  _compararEstados(anterior, actual) {
    if (!anterior) return {};

    const cambios = {
      cambioRonda: anterior.meta?.numeroRonda !== actual.meta?.numeroRonda,
      cambioTurno: anterior.meta?.turnoJugadorId !== actual.meta?.turnoJugadorId,
      cambioPregunta: anterior.rondaActual?.preguntaId !== actual.rondaActual?.preguntaId,
      cambioTormenta:
        Boolean(anterior.eventoEspecial?.activo) !== Boolean(actual.eventoEspecial?.activo),
      cambioVictoria:
        anterior.meta?.estado !== actual.meta?.estado && actual.meta?.estado === 'finalizada',
      jugadores: {}
    };

    for (const id of Object.keys(actual.jugadores || {})) {
      const jAnt = anterior.jugadores?.[id];
      const jAct = actual.jugadores[id];
      if (!jAnt) continue;

      cambios.jugadores[id] = {
        posicionCambio: jAnt.posicion !== jAct.posicion,
        puntosTotalesCambio: jAnt.puntosTotales !== jAct.puntosTotales,
        puntosRondaCambio: jAnt.puntosRonda !== jAct.puntosRonda,
        galletasCambio: jAnt.inventario?.galletas !== jAct.inventario?.galletas,
        zanahoriasCambio: jAnt.inventario?.zanahorias !== jAct.inventario?.zanahorias,
        averiaCambio: Boolean(jAnt.averia?.activa) !== Boolean(jAct.averia?.activa)
      };
    }

    return cambios;
  }
}