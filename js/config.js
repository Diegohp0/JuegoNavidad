/**
 * Configuración central del juego navideño.
 * Todos los parámetros secundarios pueden modificarse aquí sin alterar el motor.
 */
export const CONFIG = Object.freeze({
  CONTRASENA_MODERADOR: 'navidad2026',

  TOTAL_CASAS: 10,
  PUNTOS_POR_CASA: 100,
  META_POSICION: 1000,
  POSICION_MINIMA: 0,

  MAX_ERRORES_TURNO: 3,
  AUTO_CERRAR_RONDA_TRES_ERRORES: false,

  RETROCESO_LUCES: 10,
  BONUS_DECORACION: 20,
  MAX_ZANAHORIAS: 1,
  MAX_GALLETAS_POR_RONDA: 1,

  PROBABILIDADES_CASA: Object.freeze({
    nada: 30,
    galleta: 20,
    zanahoria: 20,
    decoracion: 15,
    luces: 15
  }),

  MAX_PENALIZACION_TORMENTA: 50,
  INTENSIDAD_TORMENTA_DEFECTO: 0.5,
  INTERVALO_SUGERENCIA_EVENTO_MS: 30000,
  PROBABILIDAD_SUGERENCIA_EVENTO: 0.05,

  MAX_EVENTOS_HISTORIAL: 40,

  JUGADORES_BASE: Object.freeze([
    { id: 'j1', nombre: 'Jugador 1', color: '#d62828' },
    { id: 'j2', nombre: 'Jugador 2', color: '#1d7874' }
  ])
});

/**
 * Credenciales públicas de Firebase Realtime Database.
 */
export const FIREBASE_CONFIG = {
  apiKey: 'TU_API_KEY',
  authDomain: 'TU_PROYECTO.firebaseapp.com',
  databaseURL: 'https://TU_PROYECTO-default-rtdb.firebaseio.com',
  projectId: 'TU_PROYECTO',
  storageBucket: 'TU_PROYECTO.appspot.com',
  messagingSenderId: 'TU_SENDER_ID',
  appId: 'TU_APP_ID'
};