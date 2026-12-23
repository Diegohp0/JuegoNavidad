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
  apiKey: "AIzaSyDGcgJd9Q6e449COr6covfiTzbn3iwZvsA",
  authDomain: "juegonavidad-d6cf7.firebaseapp.com",
  databaseURL: "https://juegonavidad-d6cf7-default-rtdb.firebaseio.com",
  projectId: "juegonavidad-d6cf7",
  storageBucket: "juegonavidad-d6cf7.firebasestorage.app",
  messagingSenderId: "1090898968737",
  appId: "1:1090898968737:web:c67398be3bfae5469630e0"
};
