/**
 * Capa de sincronización con Firebase Realtime Database (y respaldo local multi-pestaña si aún no hay credenciales).
 * Compatible con GitHub Pages usando el SDK modular vía CDN.
 */
import { FIREBASE_CONFIG } from './config.js';

const RUTA_PARTIDA = 'partida';
const CLAVE_LOCAL_STORAGE = 'aventura_navidena_estado_local_v1';
const CANAL_LOCAL = 'aventura_navidena_sync_v1';
const SDK_BASE = 'https://www.gstatic.com/firebasejs/13.5.1';

let sdkCargado = null;
let appFirebase = null;
let dbFirebase = null;
let canalBroadcast = null;

export function estaFirebaseConfigurada(config = FIREBASE_CONFIG) {
  return Boolean(
    config &&
    config.apiKey &&
    config.databaseURL &&
    !config.apiKey.includes('TU_API_KEY') &&
    !config.databaseURL.includes('TU_PROYECTO')
  );
}

function obtenerCanalBroadcast() {
  if (!canalBroadcast && typeof BroadcastChannel !== 'undefined') {
    canalBroadcast = new BroadcastChannel(CANAL_LOCAL);
  }
  return canalBroadcast;
}

export async function inicializarTransporte() {
  if (!estaFirebaseConfigurada()) {
    return { modo: 'local', conectado: true };
  }

  if (!sdkCargado) {
    const [appMod, dbMod] = await Promise.all([
      import(`${SDK_BASE}/firebase-app.js`),
      import(`${SDK_BASE}/firebase-database.js`)
    ]);
    sdkCargado = { appMod, dbMod };
  }

  const { initializeApp, getApps } = sdkCargado.appMod;
  const { getDatabase } = sdkCargado.dbMod;

  appFirebase = getApps().length ? getApps()[0] : initializeApp(FIREBASE_CONFIG);
  dbFirebase = getDatabase(appFirebase);

  return { modo: 'firebase', conectado: true };
}

export async function leerEstadoPartidaUnaVez() {
  if (!estaFirebaseConfigurada()) {
    try {
      const crudo = window.localStorage.getItem(CLAVE_LOCAL_STORAGE);
      return crudo ? JSON.parse(crudo) : null;
    } catch {
      return null;
    }
  }

  await inicializarTransporte();
  const { ref, get } = sdkCargado.dbMod;
  const snapshot = await get(ref(dbFirebase, RUTA_PARTIDA));
  return snapshot.exists() ? snapshot.val() : null;
}

export async function publicarEstadoPartida(estadoCompartido) {
  if (!estaFirebaseConfigurada()) {
    const serializado = JSON.stringify(estadoCompartido);
    window.localStorage.setItem(CLAVE_LOCAL_STORAGE, serializado);
    const canal = obtenerCanalBroadcast();
    if (canal) {
      canal.postMessage({ tipo: 'estado_actualizado', estado: estadoCompartido });
    }
    return { modo: 'local' };
  }

  await inicializarTransporte();
  const { ref, update } = sdkCargado.dbMod;

  await update(ref(dbFirebase), {
    [RUTA_PARTIDA]: estadoCompartido
  });
  return { modo: 'firebase' };
}

export async function suscribirseAPartida(onEstado, onError = null) {
  if (!estaFirebaseConfigurada()) {
    const estadoInicial = await leerEstadoPartidaUnaVez();
    onEstado(estadoInicial);

    const canal = obtenerCanalBroadcast();
    const manejarMensaje = (ev) => {
      if (ev.data?.tipo === 'estado_actualizado') {
        onEstado(ev.data.estado);
      }
    };
    const manejarStorage = (ev) => {
      if (ev.key === CLAVE_LOCAL_STORAGE && ev.newValue) {
        try {
          onEstado(JSON.parse(ev.newValue));
        } catch (err) {
          if (onError) onError(err);
        }
      }
    };

    if (canal) canal.addEventListener('message', manejarMensaje);
    window.addEventListener('storage', manejarStorage);

    return () => {
      if (canal) canal.removeEventListener('message', manejarMensaje);
      window.removeEventListener('storage', manejarStorage);
    };
  }

  await inicializarTransporte();
  const { ref, onValue, off } = sdkCargado.dbMod;
  const nodoPartida = ref(dbFirebase, RUTA_PARTIDA);

  const listener = onValue(
    nodoPartida,
    (snapshot) => {
      onEstado(snapshot.exists() ? snapshot.val() : null);
    },
    (error) => {
      if (onError) onError(error);
    }
  );

  return () => off(nodoPartida, 'value', listener);
}

export async function suscribirseAConexion(onCambioConexion) {
  if (!estaFirebaseConfigurada()) {
    onCambioConexion({ conectado: true, modo: 'local' });
    return () => {};
  }

  await inicializarTransporte();
  const { ref, onValue, off } = sdkCargado.dbMod;
  const nodoConexion = ref(dbFirebase, '.info/connected');

  const listener = onValue(nodoConexion, (snapshot) => {
    onCambioConexion({
      conectado: Boolean(snapshot.val()),
      modo: 'firebase'
    });
  });

  return () => off(nodoConexion, 'value', listener);
}