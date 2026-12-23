/**
 * Controlador visual y de solo lectura para la vista de Participantes.
 * Sincroniza el estado de Firebase mediante GestorEstadoCliente y delega
 * todas las animaciones locales a MotorAnimacionesEscenario.
 */
import { CONFIG } from './config.js';
import { GestorEstadoCliente } from './estado.js';
import {
  MotorAnimacionesEscenario,
  posicionAPorcentajeX
} from './animaciones.js';

function escaparHTML(texto) {
  return String(texto ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

const PALETAS_CASAS = [
  { pared: '#8c3b32', techo: '#3a5a78', puerta: '#4e2a1e' },
  { pared: '#5c4d7d', techo: '#2c4257', puerta: '#6b3e26' },
  { pared: '#2f6f68', techo: '#3c566e', puerta: '#5a321d' },
  { pared: '#9a5b32', techo: '#2a4560', puerta: '#3f2216' },
  { pared: '#73445e', techo: '#314f6c', puerta: '#4d2b18' }
];

const ETIQUETAS_ENCUENTRO = {
  nada: 'Casa tranquila (sin premio)',
  galleta: '¡Galleta! (x2 en la siguiente ronda)',
  zanahoria: '¡Zanahoria! (escudo contra avería)',
  decoracion: '¡Decoración navideña! (+20 avance)',
  luces: '¡Luces encendidas! (retroceso de 10 pts)'
};

function svgIconoGalleta() {
  return `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="9" fill="#d9934c" stroke="#f7d098" stroke-width="1.5"/>
      <circle cx="9" cy="9" r="1.4" fill="#4f2912"/>
      <circle cx="15" cy="10" r="1.4" fill="#4f2912"/>
      <circle cx="11" cy="15" r="1.4" fill="#4f2912"/>
    </svg>
  `;
}

function svgIconoZanahoria() {
  return `
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M15 4 L19 3 L17 7 Z" fill="#3da35d"/>
      <path d="M13 3 L16 6 L12 6 Z" fill="#52b788"/>
      <path d="M5 19 L14 6 L18 10 Z" fill="#f77f00" stroke="#ffd166" stroke-width="1.2"/>
    </svg>
  `;
}

function svgCasaNavidena(numeroCasa) {
  const paleta = PALETAS_CASAS[(numeroCasa - 1) % PALETAS_CASAS.length];
  return `
    <svg class="casa-svg" viewBox="0 0 100 100" aria-label="Casa ${numeroCasa}">
      <rect x="65" y="16" width="12" height="22" rx="2" fill="#6b3b2b"/>
      <rect x="63" y="14" width="16" height="6" rx="3" fill="#eef6ff"/>
      <rect x="16" y="46" width="68" height="44" rx="4" fill="${paleta.pared}" stroke="#14233b" stroke-width="2"/>
      <polygon points="8,48 50,16 92,48" fill="${paleta.techo}" stroke="#14233b" stroke-width="2"/>
      <path d="M6,47 Q28,31 50,14 Q72,31 94,47 Q84,53 74,47 Q62,53 50,47 Q38,53 26,47 Q16,53 6,47 Z" fill="#f4f9ff"/>
      <rect x="42" y="61" width="16" height="29" rx="3" fill="${paleta.puerta}" stroke="#27140d" stroke-width="1.5"/>
      <circle cx="50" cy="70" r="4.5" fill="none" stroke="#2d936c" stroke-width="2.5"/>
      <circle cx="50" cy="66" r="1.3" fill="#e63946"/>
      <rect class="casa-ventana" x="22" y="57" width="14" height="14" rx="2" stroke="#eef6ff" stroke-width="1.5"/>
      <line x1="29" y1="57" x2="29" y2="71" stroke="#1b2b44" stroke-width="1.2"/>
      <line x1="22" y1="64" x2="36" y2="64" stroke="#1b2b44" stroke-width="1.2"/>
      <rect class="casa-ventana" x="64" y="57" width="14" height="14" rx="2" stroke="#eef6ff" stroke-width="1.5"/>
      <line x1="71" y1="57" x2="71" y2="71" stroke="#1b2b44" stroke-width="1.2"/>
      <line x1="64" y1="64" x2="78" y2="64" stroke="#1b2b44" stroke-width="1.2"/>
      <circle cx="22" cy="49" r="2.2" fill="#ff595e"/>
      <circle cx="36" cy="50" r="2.2" fill="#ffca3a"/>
      <circle cx="50" cy="49" r="2.2" fill="#8ac926"/>
      <circle cx="64" cy="50" r="2.2" fill="#1982c4"/>
      <circle cx="78" cy="49" r="2.2" fill="#ff595e"/>
    </svg>
  `;
}

function svgTrineoConRenos(jugador) {
  const esJ1 = jugador.id === 'j1';
  const colorCuerpo = esJ1 ? '#d62828' : '#1d7874';
  const colorDetalle = esJ1 ? '#f4b942' : '#a8f5ee';
  const narizGuia = esJ1 ? '#ff3b3b' : '#ffd166';

  return `
    <svg class="trineo-svg" viewBox="0 0 160 66" aria-label="Trineo de ${escaparHTML(jugador.nombre)}">
      <path d="M12,56 L58,56 Q68,56 71,48" fill="none" stroke="${colorDetalle}" stroke-width="3.2" stroke-linecap="round"/>
      <line x1="22" y1="48" x2="22" y2="56" stroke="${colorDetalle}" stroke-width="2.5"/>
      <line x1="48" y1="48" x2="48" y2="56" stroke="${colorDetalle}" stroke-width="2.5"/>
      <circle cx="25" cy="31" r="9" fill="#9a5b25"/>
      <rect x="29" y="24" width="11" height="11" rx="2" fill="#f4b942"/>
      <line x1="34.5" y1="24" x2="34.5" y2="35" stroke="#d62828" stroke-width="2"/>
      <path d="M12,30 Q14,49 26,49 L56,49 Q63,49 65,36 L55,36 Q52,41 44,41 L26,41 Q20,41 18,30 Z"
            fill="${colorCuerpo}" stroke="${colorDetalle}" stroke-width="2"/>
      <line x1="63" y1="39" x2="112" y2="36" stroke="#f4d58d" stroke-width="1.4"/>
      <g transform="translate(82, 22)">
        <ellipse cx="14" cy="20" rx="11" ry="6.5" fill="#7f4f24"/>
        <line x1="7" y1="25" x2="6" y2="35" stroke="#582f0e" stroke-width="2.4" stroke-linecap="round"/>
        <line x1="19" y1="25" x2="21" y2="35" stroke="#582f0e" stroke-width="2.4" stroke-linecap="round"/>
        <circle cx="24" cy="12" r="5" fill="#936639"/>
        <path d="M23,8 L21,1 M24,5 L27,2" stroke="#d8b894" stroke-width="1.6" stroke-linecap="round"/>
        <circle cx="28" cy="12" r="1.6" fill="#2b1708"/>
      </g>
      <g transform="translate(116, 20)">
        <ellipse cx="14" cy="20" rx="11.5" ry="6.8" fill="#8b5a2b"/>
        <line x1="7" y1="25" x2="5" y2="36" stroke="#582f0e" stroke-width="2.4" stroke-linecap="round"/>
        <line x1="20" y1="25" x2="23" y2="36" stroke="#582f0e" stroke-width="2.4" stroke-linecap="round"/>
        <circle cx="25" cy="12" r="5.2" fill="#a47148"/>
        <path d="M23,7 L21,0 M25,4 L29,1" stroke="#e6ccb2" stroke-width="1.6" stroke-linecap="round"/>
        <circle cx="30" cy="12" r="2.2" fill="${narizGuia}"/>
      </g>
    </svg>
  `;
}

export class ControladorParticipantes {
  constructor({ raiz = document, onProcesarActualizacion = null } = {}) {
    this.raiz = raiz;
    this.gestorEstado = new GestorEstadoCliente();
    this.onProcesarActualizacion = onProcesarActualizacion;
    this._colaNotificaciones = [];
    this._procesandoCola = false;
    this._preguntaColapsada = false;

    this._enlazarElementos();
    this._construirEscenarioBase();
    this._enlazarControlesUI();

    this.animaciones = new MotorAnimacionesEscenario({
      canvasNieve: this.el.canvasNieve,
      escenarioEl: this.el.escenarioCiudad,
      viewportEl: this.el.escenarioViewport,
      capaCasasEl: this.el.capaCasas,
      capaTrineosEl: this.el.capaTrineos
    });
  }

  _enlazarElementos() {
    this.el = {
      badgeConexion: this.raiz.getElementById('part-badge-conexion'),
      badgeRonda: this.raiz.getElementById('part-badge-ronda'),
      btnTogglePregunta: this.raiz.getElementById('btn-toggle-pregunta'),
      marcadorSuperior: this.raiz.getElementById('part-marcador-superior'),
      estadoVacio: this.raiz.getElementById('part-estado-espera'),
      contenidoActivo: this.raiz.getElementById('part-contenido-activo'),
      ventanaPregunta: this.raiz.getElementById('part-ventana-pregunta'),
      bannerTormenta: this.raiz.getElementById('part-banner-tormenta'),
      bannerVictoria: this.raiz.getElementById('part-banner-victoria'),
      avisoEvento: this.raiz.getElementById('part-aviso-evento'),

      escenarioCiudad: this.raiz.getElementById('escenario-ciudad'),
      canvasNieve: this.raiz.getElementById('canvas-nieve'),
      escenarioViewport: this.raiz.getElementById('escenario-viewport'),
      capaPinos: this.raiz.getElementById('capa-pinos'),
      capaCasas: this.raiz.getElementById('capa-casas'),
      capaTrineos: this.raiz.getElementById('capa-trineos')
    };
  }

  _enlazarControlesUI() {
    if (this.el.btnTogglePregunta) {
      this.el.btnTogglePregunta.addEventListener('click', () => {
        this._preguntaColapsada = !this._preguntaColapsada;
        this.el.ventanaPregunta.classList.toggle('colapsada', this._preguntaColapsada);
        this.el.btnTogglePregunta.textContent = this._preguntaColapsada
          ? 'Mostrar pregunta'
          : 'Ocultar pregunta';
      });
    }
  }

  _construirEscenarioBase() {
    if (this.el.capaPinos) {
      const pinos = [];
      for (let i = 0; i < 18; i += 1) {
        const clase = i % 3 === 0 ? 'pino-decorativo grande' : 'pino-decorativo';
        pinos.push(`
          <svg class="${clase}" viewBox="0 0 40 60">
            <rect x="17" y="48" width="6" height="12" fill="#4e2e1a"/>
            <polygon points="20,4 35,26 5,26" fill="#174c45"/>
            <polygon points="20,16 37,38 3,38" fill="#1b5e54"/>
            <polygon points="20,27 39,50 1,50" fill="#1f6d61"/>
            <polygon points="20,4 26,13 14,13" fill="#e8f3ff"/>
          </svg>
        `);
      }
      this.el.capaPinos.innerHTML = pinos.join('');
    }

    if (this.el.capaCasas) {
      const casasHTML = [];
      for (let c = 1; c <= CONFIG.TOTAL_CASAS; c += 1) {
        const posX = posicionAPorcentajeX(c * CONFIG.PUNTOS_POR_CASA);
        casasHTML.push(`
          <div class="casa-nodo" data-casa="${c}" style="left: ${posX.toFixed(2)}%;">
            ${svgCasaNavidena(c)}
            <span class="casa-numero">Casa ${c}</span>
          </div>
        `);
      }
      this.el.capaCasas.innerHTML = casasHTML.join('');
    }
  }

  iniciar() {
    this.reiniciar();
    this.animaciones.iniciar();
  }

  detener() {
    this.animaciones.detener();
  }

  reiniciar() {
    this.gestorEstado.reiniciar();
    this._colaNotificaciones = [];
    this._preguntaColapsada = false;
    if (this.el.ventanaPregunta) {
      this.el.ventanaPregunta.classList.remove('colapsada');
    }
    if (this.el.btnTogglePregunta) {
      this.el.btnTogglePregunta.textContent = 'Ocultar pregunta';
    }
    if (this.el.escenarioCiudad) {
      this.el.escenarioCiudad.classList.remove('tormenta-activa');
    }
  }

  actualizarEstadoConexion({ conectado, modo }) {
    if (!this.el.badgeConexion) return;
    if (modo === 'local') {
      this.el.badgeConexion.textContent = 'Sincronización local';
      this.el.badgeConexion.className = 'badge badge-info';
      return;
    }
    this.el.badgeConexion.textContent = conectado ? 'En vivo' : 'Reconectando...';
    this.el.badgeConexion.className = `badge ${conectado ? 'badge-info' : 'badge-alerta'}`;
  }

  recibirSnapshot(nuevoEstado) {
    const resultado = this.gestorEstado.procesarSnapshot(nuevoEstado);

    if (resultado.vacio) {
      this.el.estadoVacio.classList.remove('oculto');
      this.el.contenidoActivo.classList.add('oculto');
      return;
    }

    if (resultado.ignorado) {
      return;
    }

    this.el.estadoVacio.classList.add('oculto');
    this.el.contenidoActivo.classList.remove('oculto');

    this._renderMarcadorSuperior(resultado.estadoActual);
    this._renderVentanasEstado(resultado.estadoActual);
    this._asegurarNodosTrineos(resultado.estadoActual);

    if (resultado.esInicial || resultado.huboReinicio) {
      this.animaciones.aplicarEstadoInicial(resultado.estadoActual);
    } else {
      this.animaciones.encolarEventos(resultado.eventosNuevos, resultado.estadoActual);
      for (const evt of resultado.eventosNuevos) {
        this._encolarNotificacionEvento(evt, resultado.estadoActual);
      }
    }

    if (typeof this.onProcesarActualizacion === 'function') {
      this.onProcesarActualizacion(resultado);
    }
  }

  _renderMarcadorSuperior(estado) {
    const jugadores = Object.values(estado.jugadores || {});
    this.el.badgeRonda.textContent = `Ronda ${estado.meta.numeroRonda}`;

    this.el.marcadorSuperior.innerHTML = jugadores
      .map((j) => {
        const esTurno = j.id === estado.meta.turnoJugadorId && estado.meta.estado === 'en_curso';
        const tieneAveria = Boolean(j.averia?.activa);
        return `
          <div class="part-marcador-jugador ${esTurno ? 'es-turno' : ''}" style="border-left-color: ${escaparHTML(j.color)}">
            <div class="part-hud-info">
              <div class="part-marcador-nombre">
                <strong>${escaparHTML(j.nombre)}</strong>
                ${esTurno ? '<span class="badge badge-acento">Turno</span>' : ''}
              </div>
              <div class="part-marcador-extras">
                <span>Pos: <strong>${j.posicion}</strong>/${estado.config.metaPosicion}</span>
                <span class="hud-premio-chip ${j.inventario.galletas > 0 ? 'activo' : ''}">
                  ${svgIconoGalleta()} ${j.inventario.galletas}
                </span>
                <span class="hud-premio-chip ${j.inventario.zanahorias > 0 ? 'activo' : ''}">
                  ${svgIconoZanahoria()} ${j.inventario.zanahorias > 0 ? 'Escudo' : '0'}
                </span>
                ${tieneAveria ? '<span class="badge badge-alerta">Avería</span>' : ''}
              </div>
            </div>
            <div class="part-marcador-puntos">
              <strong>${j.puntosTotales}</strong>
              <span>pts totales</span>
            </div>
          </div>
        `;
      })
      .join('');
  }

  _renderVentanasEstado(estado) {
    const jugadorTurno = estado.jugadores[estado.meta.turnoJugadorId];
    const finalizada = estado.meta.estado === 'finalizada';
    const tormentaActiva =
      estado.eventoEspecial?.activo && estado.eventoEspecial?.tipo === 'tormenta';

    this.el.escenarioCiudad.classList.toggle('tormenta-activa', Boolean(tormentaActiva));

    if (finalizada && estado.meta.ganadorId) {
      const ganador = estado.jugadores[estado.meta.ganadorId];
      this.el.bannerVictoria.textContent =
        `¡${ganador.nombre} ganó la Aventura Navideña superando la meta (${ganador.posicion} pts)!`;
      this.el.bannerVictoria.classList.remove('oculto');
    } else {
      this.el.bannerVictoria.classList.add('oculto');
    }

    if (tormentaActiva) {
      this.el.ventanaPregunta.classList.add('oculto');
      this.el.bannerTormenta.classList.remove('oculto');
      this.el.bannerTormenta.innerHTML = `
        <h3>¡Tormenta de Nieve! Trabajo en Equipo</h3>
        <p class="tormenta-pregunta-texto">${escaparHTML(estado.eventoEspecial.preguntaTormenta?.texto || '')}</p>
        <p class="texto-ayuda">
          Intensidad: ${Number(estado.eventoEspecial.intensidad).toFixed(2)} —
          Si fallan, ambos retroceden ${Math.round(50 * estado.eventoEspecial.intensidad)} puntos.
        </p>
      `;
    } else {
      this.el.bannerTormenta.classList.add('oculto');
      this.el.ventanaPregunta.classList.remove('oculto');

      const ronda = estado.rondaActual;
      const errores = ronda.errores?.[jugadorTurno?.id] || 0;
      const maxErr = estado.config.maxErroresTurno || 3;

      const marcasErrores = Array.from({ length: maxErr }, (_, i) =>
        `<span class="strike-marca ${i < errores ? 'activo' : ''}">✕</span>`
      ).join('');

      const respuestasHTML = (ronda.respuestas || [])
        .map((r) => `
          <div class="part-respuesta ${r.revelada ? 'revelada' : 'oculta'}">
            <span>${r.revelada ? escaparHTML(r.texto) : '• • • • • • • •'}</span>
            <strong>${r.revelada ? `${r.puntos} pts` : '?'}</strong>
          </div>
        `)
        .join('');

      this.el.ventanaPregunta.innerHTML = `
        <div class="part-pregunta-cabecera">
          <div class="part-pregunta-badges">
            <span class="badge badge-info">Turno: ${escaparHTML(jugadorTurno?.nombre || '')}</span>
            <span class="part-ronda-puntos-chip">Puntos ronda actual: ${jugadorTurno?.puntosRonda ?? 0}</span>
          </div>
          <div class="part-errores-indicador" title="Errores en este turno">
            ${marcasErrores}
          </div>
        </div>
        <h2 class="part-pregunta-titulo">${escaparHTML(ronda.texto || 'Esperando pregunta...')}</h2>
        <div class="part-respuestas-grid">${respuestasHTML}</div>
      `;
    }
  }

  _asegurarNodosTrineos(estado) {
    if (!this.el.capaTrineos) return;
    const jugadores = Object.values(estado.jugadores || {});

    jugadores.forEach((j) => {
      let nodo = this.el.capaTrineos.querySelector(`[data-jugador-id="${j.id}"]`);
      if (!nodo) {
        nodo = document.createElement('div');
        nodo.dataset.jugadorId = j.id;
        nodo.className = `trineo-entidad carril-${j.id}`;
        nodo.innerHTML = `
          <div class="trineo-etiqueta"></div>
          ${svgTrineoConRenos(j)}
        `;
        this.el.capaTrineos.appendChild(nodo);
      }

      const esTurno = j.id === estado.meta.turnoJugadorId && estado.meta.estado === 'en_curso';
      const tieneAveria = Boolean(j.averia?.activa);

      nodo.classList.toggle('tiene-averia', tieneAveria);
      nodo.classList.toggle('trineo--victoria', estado.meta.estado === 'finalizada' && estado.meta.ganadorId === j.id);

      const etiqueta = nodo.querySelector('.trineo-etiqueta');
      etiqueta.className = `trineo-etiqueta ${esTurno ? 'es-turno' : ''}`;
    });
  }

  _encolarNotificacionEvento(evt, estadoActual) {
    let texto = '';
    const nombreJ = estadoActual.jugadores?.[evt.jugadorId]?.nombre || evt.jugadorId || '';

    if (evt.tipo === 'encuentro_casa') {
      texto = `${nombreJ} llegó a Casa #${evt.casa}: ${ETIQUETAS_ENCUENTRO[evt.resultado] || evt.resultado}`;
    } else if (evt.tipo === 'evento_averia') {
      texto = evt.anuladaPorZanahoria
        ? `${nombreJ} recibió avería, ¡pero su Zanahoria la anuló!`
        : `¡Avería en el trineo de ${nombreJ}! (mitad de puntos en Ronda #${evt.ronda})`;
    } else if (evt.tipo === 'evento_tormenta_inicio') {
      texto = '¡Alerta! Se desató una Tormenta de nieve';
    } else if (evt.tipo === 'evento_tormenta_fin') {
      texto = evt.fueCorrecta
        ? '¡Tormenta superada! Ambos continúan sin retroceso'
        : `Tormenta fallada: ambos trineos retroceden ${evt.retrocesoAplicado} pts`;
    } else if (evt.tipo === 'victoria') {
      const ganador = estadoActual.jugadores?.[evt.ganadorId]?.nombre || evt.ganadorId;
      texto = `¡${ganador} llegó a la meta final!`;
    }

    if (texto) {
      this._colaNotificaciones.push(texto);
      this._procesarColaAvisos();
    }
  }

  _procesarColaAvisos() {
    if (this._procesandoCola || this._colaNotificaciones.length === 0) {
      return;
    }
    this._procesandoCola = true;
    const siguiente = this._colaNotificaciones.shift();
    this.el.avisoEvento.textContent = siguiente;
    this.el.avisoEvento.classList.remove('oculto');

    setTimeout(() => {
      this._procesandoCola = false;
      if (this._colaNotificaciones.length > 0) {
        this._procesarColaAvisos();
      } else {
        this.el.avisoEvento.classList.add('oculto');
      }
    }, 2800);
  }
}