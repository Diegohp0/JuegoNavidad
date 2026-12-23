/**
 * Motor local de animaciones para la vista de Participantes:
 * - Sistema de partículas de nieve en <canvas> con transición gradual para tormenta.
 * - Cola secuencial de movimiento de trineos y efectos en casas/eventos.
 */
const POSICION_VISUAL_MAX = 1080;
const MAX_PARTICULAS_NIEVE = 320;

export function posicionAPorcentajeX(posicion) {
  const clamped = Math.max(0, Math.min(POSICION_VISUAL_MAX, Number(posicion) || 0));
  return 4 + (clamped / POSICION_VISUAL_MAX) * 92;
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function esperarMs(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class SistemaNieveCanvas {
  constructor(canvas, escenarioEl) {
    this.canvas = canvas;
    this.escenarioEl = escenarioEl;
    this.ctx = canvas ? canvas.getContext('2d') : null;

    this._rafId = null;
    this._ultimoTiempo = 0;
    this._particulas = [];
    this._ancho = 1280;
    this._alto = 720;

    this._actual = {
      cantidad: 75,
      velocidadY: 1.1,
      vientoX: 0.35,
      tamanoFactor: 1,
      opacidadTormenta: 0
    };

    this._objetivo = { ...this._actual };
    this._onResize = () => this.redimensionar();
  }

  iniciar() {
    if (!this.canvas || !this.ctx) return;
    this.detener();
    this.redimensionar();
    this._inicializarParticulas();

    window.addEventListener('resize', this._onResize);
    this._ultimoTiempo = performance.now();

    const bucle = (ahora) => {
      const dt = Math.min(0.05, (ahora - this._ultimoTiempo) / 1000);
      this._ultimoTiempo = ahora;
      this._actualizar(dt);
      this._dibujar();
      this._rafId = requestAnimationFrame(bucle);
    };

    this._rafId = requestAnimationFrame(bucle);
  }

  detener() {
    if (this._rafId !== null) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
    window.removeEventListener('resize', this._onResize);
  }

  redimensionar() {
    if (!this.canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rect = this.canvas.getBoundingClientRect();
    this._ancho = Math.max(320, rect.width || window.innerWidth);
    this._alto = Math.max(320, rect.height || window.innerHeight);

    this.canvas.width = Math.round(this._ancho * dpr);
    this.canvas.height = Math.round(this._alto * dpr);
    if (this.ctx) {
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  _inicializarParticulas() {
    this._particulas = [];
    for (let i = 0; i < MAX_PARTICULAS_NIEVE; i += 1) {
      this._particulas.push({
        x: Math.random() * this._ancho,
        y: Math.random() * this._alto,
        radio: 1.3 + Math.random() * 2.5,
        factorVel: 0.65 + Math.random() * 0.75,
        fase: Math.random() * Math.PI * 2,
        opacidad: 0.45 + Math.random() * 0.5
      });
    }
  }

  establecerClima({ tormentaActiva = false, intensidad = 0, inmediato = false } = {}) {
    const intClamped = Math.max(0, Math.min(1, Number(intensidad) || 0));

    if (tormentaActiva) {
      this._objetivo = {
        cantidad: 75 + Math.round(235 * intClamped),
        velocidadY: 1.2 + 3.8 * intClamped,
        vientoX: 0.8 + 6.5 * intClamped,
        tamanoFactor: 1 + 0.45 * intClamped,
        opacidadTormenta: 0.18 + 0.44 * intClamped
      };
    } else {
      this._objetivo = {
        cantidad: 75,
        velocidadY: 1.1,
        vientoX: 0.35,
        tamanoFactor: 1,
        opacidadTormenta: 0
      };
    }

    if (inmediato) {
      this._actual = { ...this._objetivo };
      this._aplicarVeloCSS();
    }
  }

  _aplicarVeloCSS() {
    if (this.escenarioEl) {
      this.escenarioEl.style.setProperty(
        '--tormenta-opacidad',
        this._actual.opacidadTormenta.toFixed(3)
      );
    }
  }

  _actualizar(dt) {
    const factor = Math.min(1, dt * 1.15);
    this._actual.cantidad += (this._objetivo.cantidad - this._actual.cantidad) * factor;
    this._actual.velocidadY += (this._objetivo.velocidadY - this._actual.velocidadY) * factor;
    this._actual.vientoX += (this._objetivo.vientoX - this._actual.vientoX) * factor;
    this._actual.tamanoFactor += (this._objetivo.tamanoFactor - this._actual.tamanoFactor) * factor;
    this._actual.opacidadTormenta +=
      (this._objetivo.opacidadTormenta - this._actual.opacidadTormenta) * factor;

    this._aplicarVeloCSS();

    const activas = Math.min(MAX_PARTICULAS_NIEVE, Math.round(this._actual.cantidad));
    const escalaDt = dt * 60;

    for (let i = 0; i < activas; i += 1) {
      const p = this._particulas[i];
      p.fase += 0.025 * escalaDt;
      p.y += this._actual.velocidadY * p.factorVel * escalaDt;
      p.x += (this._actual.vientoX * p.factorVel + Math.sin(p.fase) * 0.35) * escalaDt;

      if (p.y > this._alto + 8) {
        p.y = -8;
        p.x = Math.random() * this._ancho;
      }
      if (p.x > this._ancho + 10) {
        p.x = -10;
      } else if (p.x < -10) {
        p.x = this._ancho + 10;
      }
    }
  }

  _dibujar() {
    if (!this.ctx) return;
    this.ctx.clearRect(0, 0, this._ancho, this._alto);

    const activas = Math.min(MAX_PARTICULAS_NIEVE, Math.round(this._actual.cantidad));
    for (let i = 0; i < activas; i += 1) {
      const p = this._particulas[i];
      const radio = p.radio * this._actual.tamanoFactor;
      this.ctx.beginPath();
      this.ctx.arc(p.x, p.y, radio, 0, Math.PI * 2);
      this.ctx.fillStyle = `rgba(244, 249, 255, ${p.opacidad.toFixed(2)})`;
      this.ctx.fill();
    }
  }
}

const ETIQUETAS_BURBUJA_CASA = {
  nada: { texto: 'Casa tranquila', clase: 'neutro' },
  galleta: { texto: '¡Galleta x2!', clase: 'premio' },
  zanahoria: { texto: '¡Zanahoria Escudo!', clase: 'premio' },
  decoracion: { texto: '¡Decoración +20!', clase: 'premio' },
  luces: { texto: '¡Luces encendidas! -10', clase: 'alerta' }
};

export class MotorAnimacionesEscenario {
  constructor({
    canvasNieve,
    escenarioEl,
    viewportEl,
    capaCasasEl,
    capaTrineosEl
  }) {
    this.nieve = new SistemaNieveCanvas(canvasNieve, escenarioEl);
    this.escenarioEl = escenarioEl;
    this.viewportEl = viewportEl;
    this.capaCasasEl = capaCasasEl;
    this.capaTrineosEl = capaTrineosEl;

    this._posicionesVisuales = { j1: 0, j2: 0 };
    this._cola = [];
    this._procesando = false;
    this._tokenCancelacion = 0;
  }

  iniciar() {
    this.nieve.iniciar();
  }

  detener() {
    this._tokenCancelacion += 1;
    this._cola = [];
    this._procesando = false;
    this.nieve.detener();
  }

  aplicarEstadoInicial(estado) {
    this._tokenCancelacion += 1;
    this._cola = [];
    this._procesando = false;

    for (const j of Object.values(estado.jugadores || {})) {
      this._posicionesVisuales[j.id] = j.posicion;
      this._actualizarPosicionDOMTrineo(j.id, j.posicion, j.nombre);
    }

    const tormentaActiva =
      estado.eventoEspecial?.activo && estado.eventoEspecial?.tipo === 'tormenta';
    this.nieve.establecerClima({
      tormentaActiva: Boolean(tormentaActiva),
      intensidad: estado.eventoEspecial?.intensidad || 0,
      inmediato: true
    });

    this._apagarTodasLasCasas();
    this._centrarScrollEnPosicion(
      estado.jugadores?.[estado.meta.turnoJugadorId]?.posicion || 0
    );
  }

  encolarEventos(eventosNuevos, estadoActual) {
    const tormentaActiva =
      estadoActual.eventoEspecial?.activo && estadoActual.eventoEspecial?.tipo === 'tormenta';

    this.nieve.establecerClima({
      tormentaActiva: Boolean(tormentaActiva),
      intensidad: estadoActual.eventoEspecial?.intensidad || 0,
      inmediato: false
    });

    for (const evt of eventosNuevos) {
      this._cola.push({ evt, estadoSnapshot: estadoActual });
    }

    this._ejecutarCola(estadoActual);
  }

  async _ejecutarCola(ultimoEstadoConocido) {
    if (this._procesando) return;
    this._procesando = true;
    const token = this._tokenCancelacion;

    try {
      while (this._cola.length > 0) {
        if (token !== this._tokenCancelacion) return;

        const { evt, estadoSnapshot } = this._cola.shift();
        await this._reproducirEvento(evt, estadoSnapshot, token);
      }

      if (token === this._tokenCancelacion && ultimoEstadoConocido) {
        for (const j of Object.values(ultimoEstadoConocido.jugadores || {})) {
          this._posicionesVisuales[j.id] = j.posicion;
          this._actualizarPosicionDOMTrineo(j.id, j.posicion, j.nombre);
        }
      }
    } finally {
      if (token === this._tokenCancelacion) {
        this._procesando = false;
      }
    }
  }

  async _reproducirEvento(evt, estado, token) {
    const jugador = estado.jugadores?.[evt.jugadorId];

    if (evt.tipo === 'partida_iniciada') {
      this.aplicarEstadoInicial(estado);
      return;
    }

    if (evt.tipo === 'movimiento' && jugador) {
      const esRetroceso = evt.hasta < evt.desde;
      const distancia = Math.abs(evt.hasta - evt.desde);
      const duracion = Math.max(420, Math.min(1300, distancia * 9));
      await this._animarMovimientoTrineo(
        evt.jugadorId,
        jugador.nombre,
        evt.desde,
        evt.hasta,
        duracion,
        esRetroceso,
        token
      );
      return;
    }

    if (evt.tipo === 'encuentro_casa') {
      await this._animarEncuentroCasa(evt, token);
      return;
    }

    if (evt.tipo === 'evento_averia' && jugador) {
      await this._animarAveriaEnTrineo(evt, token);
      return;
    }

    if (evt.tipo === 'victoria' && evt.ganadorId) {
      const nodo = this.capaTrineosEl?.querySelector(`[data-jugador-id="${evt.ganadorId}"]`);
      if (nodo) {
        nodo.classList.add('trineo--victoria');
      }
      await esperarMs(600);
    }
  }

  _animarMovimientoTrineo(jugadorId, nombre, desde, hasta, duracionMs, esRetroceso, token) {
    return new Promise((resolve) => {
      const nodo = this.capaTrineosEl?.querySelector(`[data-jugador-id="${jugadorId}"]`);
      if (!nodo) {
        this._posicionesVisuales[jugadorId] = hasta;
        resolve();
        return;
      }

      nodo.classList.add(esRetroceso ? 'trineo--retroceso' : 'trineo--moviendo');
      const inicio = performance.now();

      const paso = (ahora) => {
        if (token !== this._tokenCancelacion) {
          nodo.classList.remove('trineo--moviendo', 'trineo--retroceso');
          resolve();
          return;
        }

        const progreso = Math.min(1, (ahora - inicio) / duracionMs);
        const posActual = desde + (hasta - desde) * easeInOutCubic(progreso);

        this._posicionesVisuales[jugadorId] = posActual;
        this._actualizarPosicionDOMTrineo(jugadorId, posActual, nombre);
        this._centrarScrollEnPosicion(posActual);

        if (progreso < 1) {
          requestAnimationFrame(paso);
        } else {
          this._posicionesVisuales[jugadorId] = hasta;
          this._actualizarPosicionDOMTrineo(jugadorId, hasta, nombre);
          nodo.classList.remove('trineo--moviendo', 'trineo--retroceso');
          resolve();
        }
      };

      requestAnimationFrame(paso);
    });
  }

  async _animarEncuentroCasa(evt, token) {
    const casaEl = this.capaCasasEl?.querySelector(`[data-casa="${evt.casa}"]`);
    if (!casaEl) return;

    const info = ETIQUETAS_BURBUJA_CASA[evt.resultado] || ETIQUETAS_BURBUJA_CASA.nada;
    this._mostrarBurbujaCasa(casaEl, info.texto, info.clase);

    if (evt.resultado === 'luces') {
      casaEl.classList.add('casa--iluminada');
      await esperarMs(650);
      setTimeout(() => {
        if (token === this._tokenCancelacion) {
          casaEl.classList.remove('casa--iluminada');
        }
      }, 1700);
      return;
    }

    casaEl.classList.add('casa--destello');
    await esperarMs(520);
    casaEl.classList.remove('casa--destello');
  }

  async _animarAveriaEnTrineo(evt, token) {
    const nodo = this.capaTrineosEl?.querySelector(`[data-jugador-id="${evt.jugadorId}"]`);
    if (!nodo) return;

    const clase = evt.anuladaPorZanahoria ? 'trineo--escudo' : 'trineo--averia-golpe';
    nodo.classList.add(clase);
    await esperarMs(850);
    if (token === this._tokenCancelacion) return;
    nodo.classList.remove(clase);
  }

  _mostrarBurbujaCasa(casaEl, texto, clase) {
    const vieja = casaEl.querySelector('.casa-burbuja');
    if (vieja) vieja.remove();

    const burbuja = document.createElement('div');
    burbuja.className = `casa-burbuja casa-burbuja--${clase}`;
    burbuja.textContent = texto;
    casaEl.appendChild(burbuja);

    setTimeout(() => {
      burbuja.remove();
    }, 2200);
  }

  _apagarTodasLasCasas() {
    if (!this.capaCasasEl) return;
    this.capaCasasEl.querySelectorAll('.casa-nodo').forEach((c) => {
      c.classList.remove('casa--iluminada', 'casa--destello');
    });
  }

  _actualizarPosicionDOMTrineo(jugadorId, posicion, nombre) {
    const nodo = this.capaTrineosEl?.querySelector(`[data-jugador-id="${jugadorId}"]`);
    if (!nodo) return;

    nodo.style.left = `${posicionAPorcentajeX(posicion).toFixed(3)}%`;
    const etiqueta = nodo.querySelector('.trineo-etiqueta');
    if (etiqueta) {
      etiqueta.textContent = `${nombre} (${Math.round(posicion)})`;
    }
  }

  _centrarScrollEnPosicion(posicion) {
    if (!this.viewportEl) return;
    const vp = this.viewportEl;
    if (vp.scrollWidth <= vp.clientWidth + 10) return;

    const fraccion = posicionAPorcentajeX(posicion) / 100;
    const objetivo = fraccion * vp.scrollWidth - vp.clientWidth / 2;
    vp.scrollLeft = Math.max(0, objetivo);
  }
}