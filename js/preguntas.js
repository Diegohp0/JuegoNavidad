/**
 * Gestión del banco de preguntas (normales y de tormenta), validación JSON y estado de ronda.
 */

export const BANCO_PREGUNTAS_DEFECTO = {
  preguntasNormales: [
    {
      id: 'preg_01',
      texto: '¿Qué cosas relacionamos con la Navidad?',
      respuestas: [
        { id: 'r1', texto: 'Regalos', puntos: 35 },
        { id: 'r2', texto: 'Árbol de Navidad', puntos: 25 },
        { id: 'r3', texto: 'Cena familiar', puntos: 20 },
        { id: 'r4', texto: 'Villancicos', puntos: 15 },
        { id: 'r5', texto: 'Nieve', puntos: 5 }
      ]
    },
    {
      id: 'preg_02',
      texto: '¿Qué platillos o bebidas son típicos de la cena navideña?',
      respuestas: [
        { id: 'r1', texto: 'Pavo o pollo relleno', puntos: 35 },
        { id: 'r2', texto: 'Ponche caliente', puntos: 25 },
        { id: 'r3', texto: 'Bacalao / Romeritos', puntos: 20 },
        { id: 'r4', texto: 'Ensalada de manzana', puntos: 12 },
        { id: 'r5', texto: 'Buñuelos o galletas', puntos: 8 }
      ]
    },
    {
      id: 'preg_03',
      texto: '¿Qué adornos se colocan en el árbol de Navidad?',
      respuestas: [
        { id: 'r1', texto: 'Esferas', puntos: 40 },
        { id: 'r2', texto: 'Serie de luces', puntos: 25 },
        { id: 'r3', texto: 'Estrella en la punta', puntos: 20 },
        { id: 'r4', texto: 'Escarcha o listones', puntos: 10 },
        { id: 'r5', texto: 'Bastones de caramelo', puntos: 5 }
      ]
    },
    {
      id: 'preg_04',
      texto: '¿Qué personajes aparecen en historias o películas navideñas?',
      respuestas: [
        { id: 'r1', texto: 'Santa Claus / Papá Noel', puntos: 40 },
        { id: 'r2', texto: 'El Grinch', puntos: 25 },
        { id: 'r3', texto: 'Rodolfo el reno', puntos: 15 },
        { id: 'r4', texto: 'Duendes / Elfos', puntos: 12 },
        { id: 'r5', texto: 'Muñeco de nieve', puntos: 8 }
      ]
    },
    {
      id: 'preg_05',
      texto: '¿Qué regalos suelen pedir los niños en Navidad?',
      respuestas: [
        { id: 'r1', texto: 'Videojuegos o consolas', puntos: 35 },
        { id: 'r2', texto: 'Bicicleta o patines', puntos: 25 },
        { id: 'r3', texto: 'Muñecos / Figuras de acción', puntos: 20 },
        { id: 'r4', texto: 'Juegos de mesa', puntos: 12 },
        { id: 'r5', texto: 'Ropa o tenis', puntos: 8 }
      ]
    },
    {
      id: 'preg_06',
      texto: '¿Qué actividades hace la familia durante diciembre?',
      respuestas: [
        { id: 'r1', texto: 'Posadas', puntos: 30 },
        { id: 'r2', texto: 'Intercambio de regalos', puntos: 25 },
        { id: 'r3', texto: 'Ver películas navideñas', puntos: 20 },
        { id: 'r4', texto: 'Decorar la casa', puntos: 15 },
        { id: 'r5', texto: 'Romper piñata', puntos: 10 }
      ]
    }
  ],
  preguntasTormenta: [
    {
      id: 'tor_01',
      texto: '¿Cómo se llama el reno famoso por tener la nariz roja que guía el trineo en la niebla?',
      respuestaCorrecta: 'Rodolfo (Rudolph)'
    },
    {
      id: 'tor_02',
      texto: '¿En qué fecha se celebra tradicionalmente la Nochebuena?',
      respuestaCorrecta: '24 de diciembre'
    },
    {
      id: 'tor_03',
      texto: '¿Cuántos renos tiran originalmente del trineo de Santa contando a Rodolfo?',
      respuestaCorrecta: '9 renos'
    },
    {
      id: 'tor_04',
      texto: '¿Qué planta verde con bayas rojas o blancas se cuelga tradicionalmente para darse un beso debajo?',
      respuestaCorrecta: 'Muérdago'
    }
  ]
};

export function validarBancoPreguntasJSON(datos) {
  if (!datos || typeof datos !== 'object') {
    throw new Error('El archivo JSON debe contener un objeto raíz válido.');
  }

  if (!Array.isArray(datos.preguntasNormales) || datos.preguntasNormales.length === 0) {
    throw new Error('El JSON debe incluir "preguntasNormales" con al menos una pregunta.');
  }

  const preguntasNormales = datos.preguntasNormales.map((p, indice) => {
    if (!p || typeof p.texto !== 'string' || !p.texto.trim()) {
      throw new Error(`La pregunta normal #${indice + 1} debe tener un texto válido.`);
    }
    if (!Array.isArray(p.respuestas) || p.respuestas.length === 0) {
      throw new Error(`La pregunta "${p.texto}" debe tener al menos una respuesta.`);
    }

    const respuestas = p.respuestas.map((r, rIdx) => {
      if (!r || typeof r.texto !== 'string' || !r.texto.trim()) {
        throw new Error(`Respuesta #${rIdx + 1} inválida en pregunta "${p.texto}".`);
      }
      const puntos = Number(r.puntos);
      if (!Number.isFinite(puntos) || puntos < 0) {
        throw new Error(`Los puntos de "${r.texto}" deben ser un número mayor o igual a 0.`);
      }
      return {
        id: String(r.id || `r${rIdx + 1}`),
        texto: r.texto.trim(),
        puntos
      };
    });

    return {
      id: String(p.id || `preg_${indice + 1}`),
      texto: p.texto.trim(),
      respuestas
    };
  });

  if (!Array.isArray(datos.preguntasTormenta) || datos.preguntasTormenta.length === 0) {
    throw new Error('El JSON debe incluir "preguntasTormenta" con al menos una pregunta de única respuesta.');
  }

  const preguntasTormenta = datos.preguntasTormenta.map((t, indice) => {
    if (!t || typeof t.texto !== 'string' || !t.texto.trim()) {
      throw new Error(`La pregunta de tormenta #${indice + 1} debe tener un texto válido.`);
    }
    if (typeof t.respuestaCorrecta !== 'string' || !t.respuestaCorrecta.trim()) {
      throw new Error(`La pregunta de tormenta "${t.texto}" debe incluir "respuestaCorrecta".`);
    }
    return {
      id: String(t.id || `tor_${indice + 1}`),
      texto: t.texto.trim(),
      respuestaCorrecta: t.respuestaCorrecta.trim()
    };
  });

  return {
    preguntasNormales,
    preguntasTormenta
  };
}

export function crearEstadoRonda(pregunta) {
  if (!pregunta) {
    return {
      preguntaId: null,
      texto: '',
      abierta: false,
      turnoFinalizado: false,
      motivoFinTurno: null,
      respuestas: [],
      errores: { j1: 0, j2: 0 }
    };
  }

  return {
    preguntaId: pregunta.id,
    texto: pregunta.texto,
    abierta: true,
    turnoFinalizado: false,
    motivoFinTurno: null,
    respuestas: pregunta.respuestas.map((r) => ({
      id: r.id,
      texto: r.texto,
      puntos: r.puntos,
      revelada: false,
      asignadaA: null
    })),
    errores: { j1: 0, j2: 0 }
  };
}

export function revelarRespuestaEnRonda(rondaActual, respuestaId, jugadorId, { permitirSinPuntuar = false } = {}) {
  if (!rondaActual || !rondaActual.preguntaId) {
    throw new Error('No hay ninguna pregunta cargada en la ronda actual.');
  }
  if (!rondaActual.abierta) {
    throw new Error('La pregunta actual está cerrada.');
  }

  const respuesta = rondaActual.respuestas.find((r) => r.id === respuestaId);
  if (!respuesta) {
    throw new Error(`No existe la respuesta "${respuestaId}" en la pregunta actual.`);
  }
  if (respuesta.revelada) {
    throw new Error('Esa respuesta ya fue revelada y no puede volver a puntuarse.');
  }

  if (rondaActual.turnoFinalizado && !permitirSinPuntuar) {
    throw new Error('El turno ya terminó por errores; no se pueden asignar más puntos en esta ronda.');
  }

  respuesta.revelada = true;
  respuesta.asignadaA = permitirSinPuntuar ? null : jugadorId;

  return {
    puntosObtenidos: permitirSinPuntuar ? 0 : respuesta.puntos,
    respuesta: { ...respuesta }
  };
}

export function registrarErrorEnRonda(rondaActual, jugadorId, maxErrores) {
  if (!rondaActual || !rondaActual.abierta) {
    throw new Error('No hay una pregunta abierta para registrar errores.');
  }
  if (rondaActual.turnoFinalizado) {
    throw new Error('El turno de este jugador ya ha finalizado.');
  }

  const erroresActuales = (rondaActual.errores[jugadorId] || 0) + 1;
  rondaActual.errores[jugadorId] = erroresActuales;

  const alcanzoLimite = erroresActuales >= maxErrores;
  if (alcanzoLimite) {
    rondaActual.turnoFinalizado = true;
    rondaActual.motivoFinTurno = 'tres_errores';
  }

  return {
    errores: erroresActuales,
    turnoFinalizado: alcanzoLimite
  };
}