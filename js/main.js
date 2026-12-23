/**
 * Punto de entrada de la aplicación: gestiona el menú inicial,
 * la conexión a Firebase / modo local y los roles de Moderador y Participante.
 */
import { CONFIG } from './config.js';
import { MotorPartida } from './partida.js';
import { ControladorModerador } from './moderador.js';
import { ControladorParticipantes } from './participantes.js';
import {
  estaFirebaseConfigurada,
  inicializarTransporte,
  leerEstadoPartidaUnaVez,
  publicarEstadoPartida,
  suscribirseAPartida,
  suscribirseAConexion
} from './firebase.js';

const vistaMenu = document.getElementById('vista-menu');
const vistaModerador = document.getElementById('vista-moderador');
const vistaParticipantes = document.getElementById('vista-participantes');

const modalPass = document.getElementById('modal-password-mod');
const formPass = document.getElementById('form-password-mod');
const inputPass = document.getElementById('input-password-mod');
const errorPass = document.getElementById('error-password-mod');

const btnAbrirModalMod = document.getElementById('btn-abrir-modal-mod');
const btnCancelarMod = document.getElementById('btn-cancelar-mod');
const btnEntrarPart = document.getElementById('btn-entrar-participante');
const btnSalirMenuMod = document.getElementById('btn-salir-menu-mod');
const btnSalirMenuPart = document.getElementById('btn-salir-menu-part');

let motorActivo = null;
let controladorModerador = null;
let controladorParticipantes = null;
let desuscribirPartida = null;
let desuscribirConexion = null;

function mostrarVista(vista) {
  vistaMenu.classList.add('oculto');
  vistaModerador.classList.add('oculto');
  vistaParticipantes.classList.add('oculto');
  vista.classList.remove('oculto');
}

function abrirModalContrasena() {
  inputPass.value = '';
  errorPass.classList.add('oculto');
  modalPass.classList.remove('oculto');
  inputPass.focus();
}

function cerrarModalContrasena() {
  modalPass.classList.add('oculto');
}

function limpiarSuscripciones() {
  if (typeof desuscribirPartida === 'function') {
    desuscribirPartida();
    desuscribirPartida = null;
  }
  if (typeof desuscribirConexion === 'function') {
    desuscribirConexion();
    desuscribirConexion = null;
  }
}

async function iniciarModoModerador() {
  limpiarSuscripciones();
  if (controladorParticipantes) {
    controladorParticipantes.detener();
  }
  mostrarVista(vistaModerador);

  if (!motorActivo) {
    motorActivo = new MotorPartida({
      onCambioEstado: async (estadoCompartido, { soloLocal } = {}) => {
        if (controladorModerador) {
          controladorModerador.renderizar();
        }
        if (!soloLocal) {
          try {
            await publicarEstadoPartida(estadoCompartido);
          } catch (err) {
            if (controladorModerador) {
              controladorModerador.actualizarBadgeSincronizacion('Error al publicar en Firebase');
              controladorModerador.agregarBitacora(`Error de sincronización: ${err.message}`);
            }
          }
        }
      }
    });
  }

  if (!controladorModerador) {
    controladorModerador = new ControladorModerador({ motor: motorActivo });
  }

  controladorModerador.actualizarBadgeSincronizacion(
    estaFirebaseConfigurada() ? 'Conectando a Firebase...' : 'Modo local multi-pestaña'
  );

  try {
    await inicializarTransporte();
    const estadoExistente = await leerEstadoPartidaUnaVez();

    if (estadoExistente && estadoExistente.meta && estadoExistente.jugadores) {
      motorActivo.restaurarDesdeEstado(estadoExistente);
      controladorModerador.agregarBitacora('Estado existente recuperado tras reconexión.');
    } else {
      await publicarEstadoPartida(motorActivo.exportarEstadoCompartido());
      controladorModerador.agregarBitacora('Estado inicial publicado.');
    }

    desuscribirConexion = await suscribirseAConexion(({ conectado, modo }) => {
      if (!controladorModerador) return;
      if (modo === 'local') {
        controladorModerador.actualizarBadgeSincronizacion('Sincronización local (sin Firebase)');
      } else {
        controladorModerador.actualizarBadgeSincronizacion(
          conectado ? 'Firebase conectado' : 'Sin conexión (reintentando...)'
        );
      }
    });
  } catch (err) {
    controladorModerador.actualizarBadgeSincronizacion('Error de conexión');
    controladorModerador.agregarBitacora(`No se pudo conectar a Firebase: ${err.message}`);
  }

  controladorModerador.iniciar();
}

async function iniciarModoParticipante() {
  limpiarSuscripciones();
  mostrarVista(vistaParticipantes);

  if (!controladorParticipantes) {
    controladorParticipantes = new ControladorParticipantes();
  }
  controladorParticipantes.iniciar();

  try {
    await inicializarTransporte();

    desuscribirConexion = await suscribirseAConexion((estadoCon) => {
      controladorParticipantes.actualizarEstadoConexion(estadoCon);
    });

    desuscribirPartida = await suscribirseAPartida(
      (estadoRemoto) => {
        controladorParticipantes.recibirSnapshot(estadoRemoto);
      },
      (err) => {
        controladorParticipantes.actualizarEstadoConexion({
          conectado: false,
          modo: estaFirebaseConfigurada() ? 'firebase' : 'local'
        });
        console.error('Error en listener de participantes:', err);
      }
    );
  } catch (err) {
    controladorParticipantes.actualizarEstadoConexion({
      conectado: false,
      modo: 'firebase'
    });
    console.error('No se pudo iniciar la escucha en Firebase:', err);
  }
}

function volverAlMenu() {
  limpiarSuscripciones();
  if (controladorModerador) {
    controladorModerador.detener();
  }
  if (controladorParticipantes) {
    controladorParticipantes.detener();
  }
  mostrarVista(vistaMenu);
}

btnAbrirModalMod.addEventListener('click', abrirModalContrasena);
btnCancelarMod.addEventListener('click', cerrarModalContrasena);

formPass.addEventListener('submit', (e) => {
  e.preventDefault();
  if (inputPass.value === CONFIG.CONTRASENA_MODERADOR) {
    cerrarModalContrasena();
    iniciarModoModerador();
  } else {
    errorPass.textContent = 'Contraseña incorrecta.';
    errorPass.classList.remove('oculto');
  }
});

btnEntrarPart.addEventListener('click', iniciarModoParticipante);
btnSalirMenuMod.addEventListener('click', volverAlMenu);
btnSalirMenuPart.addEventListener('click', volverAlMenu);