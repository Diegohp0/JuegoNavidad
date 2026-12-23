/**
 * Batería completa de pruebas de reglas y casos límite del motor y sincronización.
 * Compatible tanto con Node.js (pruebas.mjs) como con el navegador (pruebas.html).
 */
import { CONFIG } from '../js/config.js';
import { MotorPartida } from '../js/partida.js';
import { GestorEstadoCliente } from '../js/estado.js';
import { TIPOS_EVENTO_ESPECIAL, calcularRetrocesoTormenta } from '../js/eventos.js';

function crearBancoPruebas() {
  return {
    preguntasNormales: [
      {
        id: 'p1',
        texto: 'Pregunta prueba 1',
        respuestas: [
          { id: 'r1', texto: 'Respuesta 25', puntos: 25 },
          { id: 'r2', texto: 'Respuesta 35', puntos: 35 },
          { id: 'r3', texto: 'Respuesta 50', puntos: 50 },
          { id: 'r4', texto: 'Respuesta 110', puntos: 110 },
          { id: 'r5', texto: 'Respuesta 250', puntos: 250 }
        ]
      },
      {
        id: 'p2',
        texto: 'Pregunta prueba 2',
        respuestas: [
          { id: 'r1', texto: 'Respuesta 40', puntos: 40 },
          { id: 'r2', texto: 'Respuesta 60', puntos: 60 },
          { id: 'r3', texto: 'Respuesta 20', puntos: 20 }
        ]
      }
    ],
    preguntasTormenta: [
      {
        id: 't1',
        texto: 'Pregunta de tormenta 1',
        respuestaCorrecta: 'Rodolfo'
      }
    ]
  };
}

export function ejecutarBateriaPruebas() {
  const resultados = [];

  function probar(nombre, fn) {
    try {
      fn();
      resultados.push({ nombre, ok: true });
    } catch (err) {
      resultados.push({ nombre, ok: false, error: err.message });
    }
  }

  function afirmar(condicion, mensaje) {
    if (!condicion) {
      throw new Error(mensaje);
    }
  }

  function afirmarIgual(actual, esperado, mensaje) {
    if (actual !== esperado) {
      throw new Error(`${mensaje} (esperado: ${esperado}, actual: ${actual})`);
    }
  }

  probar('1. Rondas, no doble puntuación y fin de turno al 3er error', () => {
    const motor = new MotorPartida({
      config: { ...CONFIG, PROBABILIDADES_CASA: { nada: 100, galleta: 0, zanahoria: 0, decoracion: 0, luces: 0 } },
      bancoPreguntas: crearBancoPruebas()
    });

    afirmarIgual(motor.estado.meta.numeroRonda, 1, 'Debe iniciar en ronda 1');
    afirmarIgual(motor.estado.meta.turnoJugadorId, 'j1', 'Debe iniciar con turno de j1');

    motor.revelarRespuesta('r1');
    afirmarIgual(motor.estado.jugadores.j1.puntosRonda, 25, 'Debe sumar a puntosRonda');
    afirmarIgual(motor.estado.jugadores.j1.puntosTotales, 0, 'No debe sumar a puntosTotales antes de cerrar');
    afirmarIgual(motor.estado.jugadores.j1.posicion, 0, 'El trineo no debe moverse antes de cerrar');

    let falloDoble = false;
    try {
      motor.revelarRespuesta('r1');
    } catch {
      falloDoble = true;
    }
    afirmar(falloDoble, 'No debe permitir puntuar dos veces la misma respuesta');

    motor.registrarError();
    motor.registrarError();
    const res3 = motor.registrarError();
    afirmar(res3.turnoFinalizado, 'El 3er error debe terminar el turno');

    let falloTrasErrores = false;
    try {
      motor.revelarRespuesta('r2');
    } catch {
      falloTrasErrores = true;
    }
    afirmar(falloTrasErrores, 'Tras 3 errores no debe permitir puntuar otra respuesta');

    const sinPuntos = motor.revelarRespuesta('r2', { permitirSinPuntuar: true });
    afirmarIgual(sinPuntos.puntosObtenidos, 0, 'Revelar tras 3 errores no suma puntos');

    const cierre = motor.cerrarRonda();
    afirmarIgual(cierre.puntosBase, 25, 'Puntos base cerrados');
    afirmarIgual(motor.estado.jugadores.j1.puntosTotales, 25, 'Debe acumular en puntosTotales');
    afirmarIgual(motor.estado.meta.numeroRonda, 2, 'Debe pasar a ronda 2');
    afirmarIgual(motor.estado.meta.turnoJugadorId, 'j2', 'Debe cambiar turno a j2');
  });

  probar('2. Avance y retroceso siempre enteros (nunca decimales)', () => {
    const motor = new MotorPartida({
      config: { ...CONFIG, PROBABILIDADES_CASA: { nada: 100, galleta: 0, zanahoria: 0, decoracion: 0, luces: 0 } },
      bancoPreguntas: crearBancoPruebas()
    });

    motor.evaluarSugerenciaPeriodica({ forzar: true, tipoForzado: TIPOS_EVENTO_ESPECIAL.AVERIA });
    motor.aceptarSugerenciaEvento();

    motor.revelarRespuesta('r1');
    const cierre = motor.cerrarRonda();
    afirmarIgual(cierre.puntosAvance, 13, '25 * 0.5 debe redondearse a 13');
    afirmar(Number.isInteger(motor.estado.jugadores.j1.posicion), 'La posición debe ser entera');

    const retroceso25 = calcularRetrocesoTormenta(0.25);
    afirmarIgual(retroceso25, 13, '50 * 0.25 debe redondearse a 13');
  });

  probar('3. Travesía de múltiples casas en orden y Decoración navideña', () => {
    const motor = new MotorPartida({
      config: { ...CONFIG, PROBABILIDADES_CASA: { nada: 0, galleta: 0, zanahoria: 0, decoracion: 100, luces: 0 } },
      bancoPreguntas: crearBancoPruebas()
    });

    motor.estado.jugadores.j1.posicion = 80;
    motor.revelarRespuesta('r4');
    const cierre = motor.cerrarRonda();

    afirmarIgual(cierre.encuentrosResueltos.length, 2, 'Debe resolver Casa 1 y Casa 2 en orden');
    afirmarIgual(cierre.encuentrosResueltos[0].casa, 1, 'Primer encuentro debe ser Casa 1');
    afirmarIgual(cierre.encuentrosResueltos[1].casa, 2, 'Segundo encuentro debe ser Casa 2');
    afirmarIgual(motor.estado.jugadores.j1.posicion, 230, 'Posición final debe incluir ambos +20');
  });

  probar('4. Luces encendidas retrocede a posCasa - 10 y cancela avance restante', () => {
    const motor = new MotorPartida({
      config: { ...CONFIG, PROBABILIDADES_CASA: { nada: 0, galleta: 0, zanahoria: 0, decoracion: 0, luces: 100 } },
      bancoPreguntas: crearBancoPruebas()
    });

    motor.estado.jugadores.j1.posicion = 80;
    motor.revelarRespuesta('r5');
    const cierre = motor.cerrarRonda();

    afirmarIgual(cierre.encuentrosResueltos.length, 1, 'Solo debe resolver la Casa 1 donde salieron luces');
    afirmarIgual(cierre.encuentrosResueltos[0].casa, 1, 'Debe detenerse en Casa 1');
    afirmarIgual(motor.estado.jugadores.j1.posicion, 90, 'Debe terminar en 100 - 10 = 90');

    motor.config = { ...CONFIG, PROBABILIDADES_CASA: { nada: 0, galleta: 100, zanahoria: 0, decoracion: 0, luces: 0 } };
    motor.cerrarRonda();
    motor.revelarRespuesta('r1');
    const cierre2 = motor.cerrarRonda();
    afirmarIgual(cierre2.encuentrosResueltos[0].tipo, 'galleta', 'La misma casa 1 debe generar nuevo encuentro independiente');
  });

  probar('5. Galleta máx x2 por ronda y Zanahoria única bloquea avería', () => {
    const motor = new MotorPartida({
      config: { ...CONFIG, PROBABILIDADES_CASA: { nada: 0, galleta: 0, zanahoria: 100, decoracion: 0, luces: 0 } },
      bancoPreguntas: crearBancoPruebas()
    });

    motor.estado.jugadores.j1.inventario.galletas = 2;
    motor.revelarRespuesta('r1');
    const cierre = motor.cerrarRonda();

    afirmarIgual(cierre.puntosAvance, 50, 'Solo debe aplicar 1 galleta (x2), nunca x4');
    afirmarIgual(motor.estado.jugadores.j1.inventario.galletas, 1, 'Debe quedar 1 galleta restante');

    motor.cerrarRonda();
    motor.estado.jugadores.j1.posicion = 80;
    motor.revelarRespuesta('r5');
    motor.cerrarRonda();
    afirmarIgual(motor.estado.jugadores.j1.inventario.zanahorias, 1, 'Las zanahorias no se acumulan (máx 1)');

    motor.cerrarRonda();
    motor.evaluarSugerenciaPeriodica({ forzar: true, tipoForzado: TIPOS_EVENTO_ESPECIAL.AVERIA });
    const resAveria = motor.aceptarSugerenciaEvento();

    afirmar(resAveria.anuladaPorZanahoria, 'La zanahoria debe anular automáticamente la avería');
    afirmarIgual(motor.estado.jugadores.j1.inventario.zanahorias, 0, 'La zanahoria debe consumirse al bloquear');
    afirmar(!motor.estado.jugadores.j1.averia.activa, 'La avería no debe quedar activa');
  });

  probar('6. Galleta + Avería se compensan (x2 * 0.5) y no hay eventos simultáneos', () => {
    const motor = new MotorPartida({
      config: { ...CONFIG, PROBABILIDADES_CASA: { nada: 100, galleta: 0, zanahoria: 0, decoracion: 0, luces: 0 } },
      bancoPreguntas: crearBancoPruebas()
    });

    motor.estado.jugadores.j1.inventario.galletas = 1;
    motor.evaluarSugerenciaPeriodica({ forzar: true, tipoForzado: TIPOS_EVENTO_ESPECIAL.AVERIA });
    afirmar(!motor.puedeGenerarEvento(), 'No puede generar otro evento con sugerencia pendiente');

    motor.aceptarSugerenciaEvento();
    afirmar(!motor.puedeGenerarEvento(), 'No puede generar evento mientras haya avería activa');

    motor.revelarRespuesta('r3');
    const cierre = motor.cerrarRonda();
    afirmarIgual(cierre.puntosAvance, 50, 'Galleta (x2) y Avería (x0.5) deben compensarse');
    afirmar(motor.puedeGenerarEvento(), 'Al consumirse la avería vuelve a poder generar evento');
  });

  probar('7. Tormenta pausa ronda, aplica retroceso a ambos y respeta límite 0', () => {
    const motor = new MotorPartida({
      bancoPreguntas: crearBancoPruebas()
    });

    motor.estado.jugadores.j1.posicion = 40;
    motor.estado.jugadores.j2.posicion = 10;

    motor.evaluarSugerenciaPeriodica({ forzar: true, tipoForzado: TIPOS_EVENTO_ESPECIAL.TORMENTA });
    motor.aceptarSugerenciaEvento({ intensidad: 0.5 });

    let bloqueoPregunta = false;
    try {
      motor.revelarRespuesta('r1');
    } catch {
      bloqueoPregunta = true;
    }
    afirmar(bloqueoPregunta, 'Mientras la tormenta está activa no se puede puntuar la ronda normal');

    motor.resolverTormenta(false);
    afirmarIgual(motor.estado.jugadores.j1.posicion, 15, 'j1 debe retroceder 40 -> 15');
    afirmarIgual(motor.estado.jugadores.j2.posicion, 0, 'j2 no debe bajar de 0');
    afirmar(!motor.estado.eventoEspecial.activo, 'La tormenta debe cerrarse tras resolverla');
  });

  probar('8. Victoria solo al superar 1000 y nunca si luces lo retroceden', () => {
    const m1 = new MotorPartida({
      config: { ...CONFIG, PROBABILIDADES_CASA: { nada: 100, galleta: 0, zanahoria: 0, decoracion: 0, luces: 0 } },
      bancoPreguntas: crearBancoPruebas()
    });
    m1.estado.jugadores.j1.posicion = 975;
    m1.revelarRespuesta('r1');
    const c1 = m1.cerrarRonda();
    afirmar(!c1.gano, 'Llegar exactamente a 1000 sin superarlo no debe dar victoria');

    const m2 = new MotorPartida({
      config: { ...CONFIG, PROBABILIDADES_CASA: { nada: 0, galleta: 0, zanahoria: 0, decoracion: 100, luces: 0 } },
      bancoPreguntas: crearBancoPruebas()
    });
    m2.estado.jugadores.j1.posicion = 975;
    m2.revelarRespuesta('r1');
    const c2 = m2.cerrarRonda();
    afirmar(c2.gano, 'Superar 1000 mediante decoración en Casa 10 debe otorgar victoria');
    afirmarIgual(m2.estado.meta.ganadorId, 'j1', 'j1 debe quedar registrado como ganador');

    const m3 = new MotorPartida({
      config: { ...CONFIG, PROBABILIDADES_CASA: { nada: 0, galleta: 0, zanahoria: 0, decoracion: 0, luces: 100 } },
      bancoPreguntas: crearBancoPruebas()
    });
    m3.estado.jugadores.j1.posicion = 950;
    m3.revelarRespuesta('r4');
    const c3 = m3.cerrarRonda();
    afirmar(!c3.gano, 'Si luces encendidas retrocede en Casa 10, no debe ganar');
    afirmarIgual(m3.estado.jugadores.j1.posicion, 990, 'Debe quedar en 990');
  });

  probar('9. Carga y validación de archivo JSON de preguntas', () => {
    const motor = new MotorPartida({ bancoPreguntas: crearBancoPruebas() });

    let rechazoInvalido = false;
    try {
      motor.cargarBancoPreguntas({ preguntasNormales: [], preguntasTormenta: [] });
    } catch {
      rechazoInvalido = true;
    }
    afirmar(rechazoInvalido, 'Debe rechazar JSON sin preguntas');

    const resumen = motor.cargarBancoPreguntas(crearBancoPruebas(), { cargarPreguntaActual: true });
    afirmarIgual(resumen.totalNormales, 2, 'Debe cargar preguntas normales válidas');
    afirmarIgual(resumen.totalTormenta, 1, 'Debe cargar preguntas de tormenta válidas');
  });

  probar('10. GestorEstadoCliente: primera conexión sin historial y detección de reinicio', () => {
    const motor = new MotorPartida({
      config: { ...CONFIG, PROBABILIDADES_CASA: { nada: 100, galleta: 0, zanahoria: 0, decoracion: 0, luces: 0 } },
      bancoPreguntas: crearBancoPruebas()
    });
    motor.revelarRespuesta('r1');
    motor.cerrarRonda();

    const gestor = new GestorEstadoCliente();
    const snap1 = gestor.procesarSnapshot(motor.exportarEstadoCompartido());

    afirmar(snap1.esInicial, 'El primer snapshot debe marcar esInicial = true');
    afirmarIgual(snap1.eventosNuevos.length, 0, 'La primera conexión no debe devolver eventos históricos');

    const dup = gestor.procesarSnapshot(motor.exportarEstadoCompartido());
    afirmar(dup.ignorado, 'Snapshot con misma versión y sin eventos nuevos debe ignorarse');

    motor.revelarRespuesta('r1');
    const snap2 = gestor.procesarSnapshot(motor.exportarEstadoCompartido());
    afirmar(!snap2.esInicial, 'Actualización normal no es inicial');
    afirmarIgual(snap2.eventosNuevos.length, 1, 'Debe detectar únicamente el nuevo evento');

    motor.reiniciarPartida();
    const snapReinicio = gestor.procesarSnapshot(motor.exportarEstadoCompartido());
    afirmar(snapReinicio.huboReinicio, 'Debe detectar el reinicio aunque la versión sea menor');
  });

  return resultados;
}