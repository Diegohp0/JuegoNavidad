/**
 * Controlador de la interfaz del Panel del Moderador.
 * Conecta las acciones del DOM con el MotorPartida.
 */
import { CONFIG } from './config.js';
import { TIPOS_EVENTO_ESPECIAL, calcularRetrocesoTormenta } from './eventos.js';

const NOMBRES_ENCUENTRO = {
  nada: 'Sin premio ni contratiempo',
  galleta: 'Galleta (duplica puntos de la siguiente ronda)',
  zanahoria: 'Zanahoria (escudo contra avería)',
  decoracion: 'Decoración navideña (+20 avance inmediato)',
  luces: 'Luces encendidas (retrocede 10 puntos antes de la casa)'
};

function escaparHTML(texto) {
  return String(texto ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export class ControladorModerador {
  constructor({ motor, raiz = document }) {
    this.motor = motor;
    this.raiz = raiz;
    this.bitacora = [];
    this.intensidadTormentaSeleccionada = CONFIG.INTENSIDAD_TORMENTA_DEFECTO;

    this._enlazarElementos();
    this._enlazarEventosDOM();
  }

  _enlazarElementos() {
    this.el = {
      badgeEstado: this.raiz.getElementById('mod-badge-estado'),
      badgeRonda: this.raiz.getElementById('mod-badge-ronda'),
      badgeTurno: this.raiz.getElementById('mod-badge-turno'),
      badgeSync: this.raiz.getElementById('mod-badge-sync'),
      bannerAlerta: this.raiz.getElementById('mod-banner-alerta'),
      badgeTabEventos: this.raiz.getElementById('badge-tab-eventos'),

      tabs: [...this.raiz.querySelectorAll('.mod-tab')],
      paneles: [...this.raiz.querySelectorAll('.mod-panel')],

      resumenEstado: this.raiz.getElementById('partida-resumen-estado'),
      marcador: this.raiz.getElementById('partida-marcador'),
      btnCerrarRonda: this.raiz.getElementById('btn-cerrar-ronda'),
      btnReiniciar: this.raiz.getElementById('btn-reiniciar-partida'),
      formNombres: this.raiz.getElementById('form-nombres-jugadores'),
      inputNombreJ1: this.raiz.getElementById('input-nombre-j1'),
      inputNombreJ2: this.raiz.getElementById('input-nombre-j2'),
      listaBitacora: this.raiz.getElementById('mod-bitacora'),

      pregIndicadorTurno: this.raiz.getElementById('preg-indicador-turno'),
      pregAvisoBloqueo: this.raiz.getElementById('preg-aviso-bloqueo'),
      selectPregunta: this.raiz.getElementById('select-pregunta-ronda'),
      btnCargarPreguntaSel: this.raiz.getElementById('btn-cargar-pregunta-sel'),
      pregTextoActual: this.raiz.getElementById('preg-texto-actual'),
      pregPuntosRonda: this.raiz.getElementById('preg-puntos-ronda'),
      pregErroresActuales: this.raiz.getElementById('preg-errores-actuales'),
      pregListaRespuestas: this.raiz.getElementById('preg-lista-respuestas'),
      btnRegistrarError: this.raiz.getElementById('btn-registrar-error'),
      btnFinalizarPregunta: this.raiz.getElementById('btn-finalizar-pregunta-ronda'),
      inputCargarJSON: this.raiz.getElementById('input-cargar-json'),
      btnDescargarJSON: this.raiz.getElementById('btn-descargar-plantilla-json'),
      estadoCargaJSON: this.raiz.getElementById('estado-carga-json'),

      jugadoresGrid: this.raiz.getElementById('jugadores-detalle-grid'),

      premiosUltimos: this.raiz.getElementById('premios-ultimos-encuentros'),
      premiosHistorial: this.raiz.getElementById('premios-historial-casas'),

      eventosEstadoGen: this.raiz.getElementById('eventos-estado-generador'),
      eventosSugerencia: this.raiz.getElementById('eventos-caja-sugerencia'),
      eventosActivo: this.raiz.getElementById('eventos-caja-activo')
    };
  }

  _enlazarEventosDOM() {
    this.el.tabs.forEach((tab) => {
      tab.addEventListener('click', () => this.cambiarPestana(tab.dataset.tab));
    });

    const manejarCierreRonda = () => this._ejecutarAccionSegura(() => {
      const res = this.motor.cerrarRonda();
      const j = this.motor.exportarEstadoModerador().jugadores[res.jugadorId];
      this.agregarBitacora(
        `Ronda cerrada (${j.nombre}): +${res.puntosBase} pts base -> avance ${res.puntosAvance} (pos: ${res.posicionFinal}).`
      );
      if (res.gano) {
        this.agregarBitacora(`¡${j.nombre} superó la meta y ganó la partida!`);
      }
    });

    this.el.btnCerrarRonda.addEventListener('click', manejarCierreRonda);
    this.el.btnFinalizarPregunta.addEventListener('click', manejarCierreRonda);

    this.el.btnReiniciar.addEventListener('click', () => {
      if (!window.confirm('¿Seguro que deseas reiniciar toda la partida a Ronda 1?')) {
        return;
      }
      this._ejecutarAccionSegura(() => {
        this.motor.reiniciarPartida();
        this.bitacora = [];
        this.agregarBitacora('Partida reiniciada.');
      });
    });

    this.el.formNombres.addEventListener('submit', (e) => {
      e.preventDefault();
      this._ejecutarAccionSegura(() => {
        this.motor.actualizarNombresJugadores(
          this.el.inputNombreJ1.value,
          this.el.inputNombreJ2.value
        );
        this.agregarBitacora('Nombres de jugadores actualizados.');
      });
    });

    this.el.btnCargarPreguntaSel.addEventListener('click', () => {
      const id = this.el.selectPregunta.value;
      if (!id) return;
      this._ejecutarAccionSegura(() => {
        this.motor.seleccionarPreguntaPorId(id);
        this.agregarBitacora(`Pregunta de ronda cambiada (${id}).`);
      });
    });

    this.el.btnRegistrarError.addEventListener('click', () => {
      this._ejecutarAccionSegura(() => {
        const res = this.motor.registrarError();
        this.agregarBitacora(
          res.turnoFinalizado
            ? `Error #${res.errores}: turno finalizado por alcanzar el límite.`
            : `Error registrado (${res.errores}/${CONFIG.MAX_ERRORES_TURNO}).`
        );
      });
    });

    this.el.inputCargarJSON.addEventListener('change', async (e) => {
      const archivo = e.target.files?.[0];
      if (!archivo) return;
      try {
        const texto = await archivo.text();
        const json = JSON.parse(texto);
        const resumen = this.motor.cargarBancoPreguntas(json, { cargarPreguntaActual: true });
        this.el.estadoCargaJSON.textContent =
          `Cargadas ${resumen.totalNormales} preguntas normales y ${resumen.totalTormenta} de tormenta.`;
        this.agregarBitacora(`Archivo JSON "${archivo.name}" importado correctamente.`);
      } catch (err) {
        this.el.estadoCargaJSON.textContent = `Error al cargar JSON: ${err.message}`;
      } finally {
        e.target.value = '';
      }
    });

    this.el.btnDescargarJSON.addEventListener('click', () => {
      const plantilla = {
        preguntasNormales: this.motor.bancoPreguntas.preguntasNormales,
        preguntasTormenta: this.motor.bancoPreguntas.preguntasTormenta
      };
      const blob = new Blob([JSON.stringify(plantilla, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'preguntas-navidad.json';
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  _ejecutarAccionSegura(fn) {
    try {
      fn();
      this.renderizar();
    } catch (err) {
      window.alert(err.message);
    }
  }

  iniciar() {
    this.motor.iniciarProgramadorEventos();
    this.agregarBitacora('Panel del moderador listo.');
    this.renderizar();
  }

  detener() {
    this.motor.detenerProgramadorEventos();
  }

  actualizarBadgeSincronizacion(texto) {
    if (this.el.badgeSync) {
      this.el.badgeSync.textContent = texto;
    }
  }

  cambiarPestana(nombreTab) {
    this.el.tabs.forEach((t) => {
      const esActiva = t.dataset.tab === nombreTab;
      t.classList.toggle('activa', esActiva);
      t.setAttribute('aria-selected', String(esActiva));
    });
    this.el.paneles.forEach((p) => {
      p.classList.toggle('activa', p.id === `tab-${nombreTab}`);
    });
  }

  agregarBitacora(mensaje) {
    const hora = new Date().toLocaleTimeString('es-MX', { hour12: false });
    this.bitacora.unshift(`[${hora}] ${mensaje}`);
    if (this.bitacora.length > 30) {
      this.bitacora.pop();
    }
  }

  renderizar() {
    const estado = this.motor.exportarEstadoModerador();
    const jugadorTurno = estado.jugadores[estado.meta.turnoJugadorId];
    const tormentaActiva =
      estado.eventoEspecial.activo &&
      estado.eventoEspecial.tipo === TIPOS_EVENTO_ESPECIAL.TORMENTA;
    const finalizada = estado.meta.estado === 'finalizada';

    this.el.badgeEstado.textContent = finalizada ? 'Finalizada' : 'En curso';
    this.el.badgeEstado.className = `badge ${finalizada ? 'badge-alerta' : 'badge-info'}`;
    this.el.badgeRonda.textContent = `Ronda ${estado.meta.numeroRonda}`;
    this.el.badgeTurno.textContent = `Turno: ${jugadorTurno.nombre}`;

    this._renderBanner(estado, tormentaActiva, finalizada);

    this._renderTabPartida(estado, jugadorTurno, tormentaActiva, finalizada);
    this._renderTabPreguntas(estado, jugadorTurno, tormentaActiva, finalizada);
    this._renderTabJugadores(estado);
    this._renderTabPremios(estado);
    this._renderTabEventos(estado, jugadorTurno, tormentaActiva);
  }

  _renderBanner(estado, tormentaActiva, finalizada) {
    if (finalizada && estado.meta.ganadorId) {
      const ganador = estado.jugadores[estado.meta.ganadorId];
      this.el.bannerAlerta.className = 'mod-banner-alerta';
      this.el.bannerAlerta.textContent =
        `¡Partida finalizada! ${ganador.nombre} superó la meta (${ganador.posicion} pts de recorrido).`;
      this.el.bannerAlerta.classList.remove('oculto');
      return;
    }

    if (tormentaActiva) {
      this.el.bannerAlerta.className = 'mod-banner-alerta critico';
      this.el.bannerAlerta.textContent =
        'Tormenta de nieve activa: resuelve la pregunta cooperativa en la pestaña "Eventos especiales".';
      this.el.bannerAlerta.classList.remove('oculto');
      return;
    }

    if (estado.sugerenciaEvento) {
      const nombre = estado.sugerenciaEvento.tipo === TIPOS_EVENTO_ESPECIAL.AVERIA
        ? 'Avería de trineo'
        : 'Tormenta de nieve';
      this.el.bannerAlerta.className = 'mod-banner-alerta';
      this.el.bannerAlerta.textContent =
        `Nueva sugerencia de evento: ${nombre}. Revísala en la pestaña "Eventos especiales".`;
      this.el.bannerAlerta.classList.remove('oculto');
      return;
    }

    this.el.bannerAlerta.classList.add('oculto');
  }

  _renderTabPartida(estado, jugadorTurno, tormentaActiva, finalizada) {
    const errores = estado.rondaActual.errores[jugadorTurno.id] || 0;
    this.el.resumenEstado.innerHTML = `
      <div>Estado: <strong>${finalizada ? 'Finalizada' : 'En curso'}</strong></div>
      <div>Ronda actual: <strong>#${estado.meta.numeroRonda}</strong></div>
      <div>Jugador en turno: <strong>${escaparHTML(jugadorTurno.nombre)}</strong></div>
      <div>Puntos en esta ronda: <strong>${jugadorTurno.puntosRonda}</strong></div>
      <div>Errores del turno: <strong>${errores} / ${estado.config.maxErroresTurno}</strong></div>
      <div>Meta para ganar: <strong>&gt; ${estado.config.metaPosicion}</strong></div>
    `;

    this.el.btnCerrarRonda.disabled = finalizada || tormentaActiva;

    this.el.marcador.innerHTML = Object.values(estado.jugadores)
      .map((j) => {
        const esTurno = j.id === estado.meta.turnoJugadorId && !finalizada;
        return `
          <div class="marcador-item ${esTurno ? 'turno-activo' : ''}" style="border-left-color: ${escaparHTML(j.color)}">
            <div>
              <strong>${escaparHTML(j.nombre)}</strong>
              ${esTurno ? '<span class="badge badge-acento">Turno</span>' : ''}
              <div class="texto-ayuda">Posición: ${j.posicion} / ${estado.config.metaPosicion}</div>
            </div>
            <div>
              <strong>${j.puntosTotales} pts</strong>
            </div>
          </div>
        `;
      })
      .join('');

    if (document.activeElement !== this.el.inputNombreJ1) {
      this.el.inputNombreJ1.value = estado.jugadores.j1?.nombre || '';
    }
    if (document.activeElement !== this.el.inputNombreJ2) {
      this.el.inputNombreJ2.value = estado.jugadores.j2?.nombre || '';
    }

    this.el.listaBitacora.innerHTML = this.bitacora
      .map((linea) => `<li>${escaparHTML(linea)}</li>`)
      .join('');
  }

  _renderTabPreguntas(estado, jugadorTurno, tormentaActiva, finalizada) {
    const ronda = estado.rondaActual;
    const errores = ronda.errores[jugadorTurno.id] || 0;

    this.el.pregIndicadorTurno.textContent = `Turno: ${jugadorTurno.nombre}`;
    this.el.pregTextoActual.textContent = ronda.texto || 'Sin pregunta seleccionada';
    this.el.pregPuntosRonda.textContent = String(jugadorTurno.puntosRonda);
    this.el.pregErroresActuales.textContent = `${errores} / ${estado.config.maxErroresTurno}`;

    this.el.selectPregunta.innerHTML = estado.bancoPreguntas.preguntasNormales
      .map((p) => {
        const sel = p.id === ronda.preguntaId ? 'selected' : '';
        return `<option value="${escaparHTML(p.id)}" ${sel}>${escaparHTML(p.texto)}</option>`;
      })
      .join('');

    const bloqueadoPorTormenta = tormentaActiva;
    this.el.btnCargarPreguntaSel.disabled = finalizada || bloqueadoPorTormenta;
    this.el.btnRegistrarError.disabled = finalizada || bloqueadoPorTormenta || ronda.turnoFinalizado;
    this.el.btnFinalizarPregunta.disabled = finalizada || bloqueadoPorTormenta;

    if (bloqueadoPorTormenta) {
      this.el.pregAvisoBloqueo.textContent = 'Pausado por Tormenta de nieve activa.';
      this.el.pregAvisoBloqueo.classList.remove('oculto');
    } else if (ronda.turnoFinalizado) {
      this.el.pregAvisoBloqueo.textContent =
        'Turno finalizado por 3 errores. Puedes revelar respuestas restantes sin sumar puntos o finalizar la ronda.';
      this.el.pregAvisoBloqueo.classList.remove('oculto');
    } else {
      this.el.pregAvisoBloqueo.classList.add('oculto');
    }

    this.el.pregListaRespuestas.innerHTML = '';
    ronda.respuestas.forEach((resp) => {
      const fila = document.createElement('div');
      fila.className = `respuesta-fila ${resp.revelada ? 'revelada' : ''}`;

      const info = document.createElement('div');
      info.className = 'respuesta-info';
      info.innerHTML = `
        <strong>${escaparHTML(resp.texto)}</strong>
        <span class="respuesta-puntos">+${resp.puntos} pts</span>
        ${resp.revelada
          ? `<span class="badge badge-info">${resp.asignadaA ? 'Puntuada' : 'Revelada sin puntos'}</span>`
          : '<span class="badge badge-neutro">Oculta</span>'}
      `;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `btn ${ronda.turnoFinalizado ? 'btn-fantasma' : 'btn-secundario'}`;
      btn.textContent = resp.revelada
        ? 'Revelada'
        : (ronda.turnoFinalizado ? 'Revelar (sin puntos)' : 'Revelar y puntuar');
      btn.disabled = finalizada || bloqueadoPorTormenta || resp.revelada;

      btn.addEventListener('click', () => {
        this._ejecutarAccionSegura(() => {
          const res = this.motor.revelarRespuesta(resp.id, {
            permitirSinPuntuar: ronda.turnoFinalizado
          });
          this.agregarBitacora(
            res.puntosObtenidos > 0
              ? `Respuesta "${resp.texto}" revelada (+${res.puntosObtenidos} pts ronda).`
              : `Respuesta "${resp.texto}" revelada sin puntuar.`
          );
        });
      });

      fila.append(info, btn);
      this.el.pregListaRespuestas.append(fila);
    });
  }

  _renderTabJugadores(estado) {
    this.el.jugadoresGrid.innerHTML = Object.values(estado.jugadores)
      .map((j) => {
        const tieneAveria = j.averia?.activa;
        const averiaTexto = tieneAveria
          ? `Activa para Ronda #${j.averia.aplicaEnRonda} (mitad de puntos)`
          : (j.averia?.anuladaPorZanahoria ? 'Última avería anulada por zanahoria' : 'Sin avería');

        return `
          <article class="tarjeta" style="border-top: 4px solid ${escaparHTML(j.color)}">
            <h2>${escaparHTML(j.nombre)}</h2>
            <div class="bloque-datos">
              <div>Puntos totales: <strong>${j.puntosTotales}</strong></div>
              <div>Puntos de la ronda actual: <strong>${j.puntosRonda}</strong></div>
              <div>Posición del trineo: <strong>${j.posicion} / ${estado.config.metaPosicion}</strong></div>
              <div>Casa actual aproximada: <strong>${Math.floor(j.posicion / estado.config.puntosPorCasa)} de ${estado.config.totalCasas}</strong></div>
              <div>Galletas en inventario: <strong>${j.inventario.galletas}</strong></div>
              <div>Zanahoria (escudo): <strong>${j.inventario.zanahorias > 0 ? 'Sí (1 escudo)' : 'No'}</strong></div>
              <div>Estado de avería: <span class="badge ${tieneAveria ? 'badge-alerta' : 'badge-neutro'}">${escaparHTML(averiaTexto)}</span></div>
            </div>
          </article>
        `;
      })
      .join('');
  }

  _renderTabPremios(estado) {
    this.el.premiosUltimos.innerHTML = Object.values(estado.jugadores)
      .map((j) => {
        const ult = j.ultimoEncuentro;
        if (!ult) {
          return `
            <div class="caja-sugerencia">
              <h3>${escaparHTML(j.nombre)}</h3>
              <p class="texto-ayuda">Todavía no ha llegado a ninguna casa.</p>
            </div>
          `;
        }
        return `
          <div class="caja-sugerencia">
            <h3>${escaparHTML(j.nombre)}</h3>
            <div>Casa alcanzada: <strong>#${ult.casa}</strong></div>
            <div>Resultado: <strong>${escaparHTML(NOMBRES_ENCUENTRO[ult.tipo] || ult.tipo)}</strong></div>
            <div>Posición resultante: <strong>${ult.posicionResultante}</strong></div>
          </div>
        `;
      })
      .join('');

    const historialCasas = Object.values(estado.registroEventos || {})
      .filter((e) => e.tipo === 'encuentro_casa')
      .sort((a, b) => b.secuencia - a.secuencia);

    this.el.premiosHistorial.innerHTML = historialCasas.length
      ? historialCasas.map((e) => {
          const nombreJ = estado.jugadores[e.jugadorId]?.nombre || e.jugadorId;
          return `
            <li>
              <strong>${escaparHTML(nombreJ)}</strong> llegó a <strong>Casa #${e.casa}</strong> ->
              ${escaparHTML(NOMBRES_ENCUENTRO[e.resultado] || e.resultado)}
              (pos: ${e.posicionAntes} &rarr; ${e.posicionDespues})
            </li>
          `;
        }).join('')
      : '<li>Aún no se han producido llegadas a casas.</li>';
  }

  _renderTabEventos(estado, jugadorTurno, tormentaActiva) {
    const puedeGenerar = this.motor.puedeGenerarEvento();
    this.el.badgeTabEventos.classList.toggle('oculto', !estado.sugerenciaEvento && !tormentaActiva);

    this.el.eventosEstadoGen.innerHTML = `
      <div>Generador automático: <strong>${puedeGenerar ? 'Activo (esperando probabilidad cada 30s)' : 'En pausa (hay evento o avería activa)'}</strong></div>
      <div>Turno actual para avería: <strong>${escaparHTML(jugadorTurno.nombre)} (Ronda #${estado.meta.numeroRonda})</strong></div>
    `;

    const sug = estado.sugerenciaEvento;
    if (!sug) {
      this.el.eventosSugerencia.innerHTML =
        '<p class="texto-ayuda">No hay ninguna sugerencia pendiente en este momento.</p>';
    } else if (sug.tipo === TIPOS_EVENTO_ESPECIAL.AVERIA) {
      const tieneEscudo = jugadorTurno.inventario.zanahorias > 0;
      this.el.eventosSugerencia.innerHTML = `
        <h3>Sugerencia: Avería de Trineo</h3>
        <p>Afectará automáticamente a <strong>${escaparHTML(jugadorTurno.nombre)}</strong> en la <strong>Ronda #${estado.meta.numeroRonda}</strong>.</p>
        ${tieneEscudo
          ? '<p class="texto-ayuda">Este jugador tiene una Zanahoria: al aceptar se consumirá su escudo y la avería quedará anulada.</p>'
          : '<p class="texto-ayuda">El jugador no tiene zanahoria: recibirá la mitad de sus puntos al cerrar esta ronda.</p>'}
        <div class="acciones-fila">
          <button id="btn-aceptar-sugerencia" type="button" class="btn btn-primario">Aceptar avería</button>
          <button id="btn-rechazar-sugerencia" type="button" class="btn btn-fantasma">Rechazar</button>
        </div>
      `;
    } else {
      const retrocesoPreview = calcularRetrocesoTormenta(this.intensidadTormentaSeleccionada);
      this.el.eventosSugerencia.innerHTML = `
        <h3>Sugerencia: Tormenta de Nieve</h3>
        <p>Ambos jugadores colaborarán para responder una pregunta especial.</p>
        <div class="control-intensidad">
          <label for="slider-intensidad-tormenta" class="campo-etiqueta">
            Intensidad: <strong id="texto-intensidad-tormenta">${this.intensidadTormentaSeleccionada.toFixed(2)}</strong>
            (Retroceso si fallan: <strong id="texto-retroceso-preview">${retrocesoPreview} pts</strong>)
          </label>
          <input
            id="slider-intensidad-tormenta"
            type="range"
            min="0.1"
            max="1"
            step="0.05"
            value="${this.intensidadTormentaSeleccionada}"
          >
        </div>
        <div class="acciones-fila">
          <button id="btn-aceptar-sugerencia" type="button" class="btn btn-primario">Aceptar tormenta</button>
          <button id="btn-rechazar-sugerencia" type="button" class="btn btn-fantasma">Rechazar</button>
        </div>
      `;

      const slider = this.raiz.getElementById('slider-intensidad-tormenta');
      const txtInt = this.raiz.getElementById('texto-intensidad-tormenta');
      const txtRet = this.raiz.getElementById('texto-retroceso-preview');
      slider.addEventListener('input', () => {
        this.intensidadTormentaSeleccionada = Number(slider.value);
        txtInt.textContent = this.intensidadTormentaSeleccionada.toFixed(2);
        txtRet.textContent = `${calcularRetrocesoTormenta(this.intensidadTormentaSeleccionada)} pts`;
      });
    }

    if (sug) {
      this.raiz.getElementById('btn-aceptar-sugerencia').addEventListener('click', () => {
        this._ejecutarAccionSegura(() => {
          const res = this.motor.aceptarSugerenciaEvento({
            intensidad: this.intensidadTormentaSeleccionada
          });
          if (res.tipo === TIPOS_EVENTO_ESPECIAL.AVERIA) {
            this.agregarBitacora(
              res.anuladaPorZanahoria
                ? `Avería activada sobre ${jugadorTurno.nombre}, pero fue anulada por su Zanahoria.`
                : `Avería aplicada a ${jugadorTurno.nombre} para la Ronda #${res.ronda}.`
            );
          } else {
            this.agregarBitacora(`Tormenta de nieve activada (intensidad ${res.intensidad}).`);
          }
        });
      });

      this.raiz.getElementById('btn-rechazar-sugerencia').addEventListener('click', () => {
        this._ejecutarAccionSegura(() => {
          this.motor.rechazarSugerenciaEvento();
          this.agregarBitacora('Sugerencia de evento rechazada.');
        });
      });
    }

    if (tormentaActiva) {
      const ev = estado.eventoEspecial;
      const retroceso = calcularRetrocesoTormenta(ev.intensidad);
      this.el.eventosActivo.innerHTML = `
        <h3>Tormenta de Nieve en Curso</h3>
        <p><strong>Pregunta especial:</strong> ${escaparHTML(ev.preguntaTormenta?.texto || '')}</p>
        <div class="tormenta-respuesta-mod">
          <strong>Respuesta correcta (solo moderador):</strong>
          ${escaparHTML(ev.preguntaTormenta?.respuestaCorrecta || '')}
        </div>
        <p class="texto-ayuda">
          Intensidad: ${ev.intensidad.toFixed(2)} | Penalización si fallan: -${retroceso} pts a ambos jugadores.
        </p>
        <div class="acciones-fila">
          <button id="btn-tormenta-correcta" type="button" class="btn btn-secundario">Respuesta Correcta</button>
          <button id="btn-tormenta-incorrecta" type="button" class="btn btn-peligro">Respuesta Incorrecta (-${retroceso} pts)</button>
        </div>
      `;

      this.raiz.getElementById('btn-tormenta-correcta').addEventListener('click', () => {
        this._ejecutarAccionSegura(() => {
          this.motor.resolverTormenta(true);
          this.agregarBitacora('Tormenta superada: ambos jugadores mantienen su posición.');
        });
      });

      this.raiz.getElementById('btn-tormenta-incorrecta').addEventListener('click', () => {
        this._ejecutarAccionSegura(() => {
          const res = this.motor.resolverTormenta(false);
          this.agregarBitacora(`Tormenta fallada: ambos jugadores retroceden ${res.retrocesoAplicado} pts.`);
        });
      });
      return;
    }

    const jugadorConAveria = Object.values(estado.jugadores).find((j) => j.averia?.activa);
    if (jugadorConAveria) {
      this.el.eventosActivo.innerHTML = `
        <h3>Avería Activa</h3>
        <p>
          <strong>${escaparHTML(jugadorConAveria.nombre)}</strong> tiene una avería pendiente para la
          <strong>Ronda #${jugadorConAveria.averia.aplicaEnRonda}</strong>.
        </p>
      `;
    } else {
      this.el.eventosActivo.innerHTML =
        '<p class="texto-ayuda">No hay ningún evento especial activo en este momento.</p>';
    }
  }
}