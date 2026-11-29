// ============================================================================
// controllers/gameController.js
// Coordina el ciclo de la partida: conecta las acciones del usuario (views)
// con los datos (models) y el servidor (services).
// Se usa como hook:  const game = useGameController({ onTerminar })
// ============================================================================

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  aGrilla,
  alternarModoNotas,
  borrarCelda,
  colocarNumero,
  crearPartida,
  crearPuzzle,
  detectarConflictos,
  faltantesPorNumero,
  moverSeleccion,
  resolverPartida,
  revisarPartida,
  seleccionarCelda,
  tableroLleno,
} from '../models/tablero.js';
import { claveApiTecnica } from '../models/ranking.js';
import {
  DIFICULTAD,
  enviarPuntaje,
  enviarTecnica,
  idJugador,
  marcarTerminado,
  obtenerMiTiempo,
  terminadoEnNavegador,
  obtenerPuzzleAleatorio,
  obtenerPuzzleDelDia,
  resolverPuzzle,
} from '../services/puzzleService.js';

// El backend rechaza tiempos menores (RankingService.MIN_TIME_SECONDS).
const SEGUNDOS_MINIMOS = 30;

// Partida que se puede tocar (no existe una partida "bloqueada" tras resolverla con el botón /dev).
const editable = (p) => p && !p.bloqueada;

export function useGameController({ onTerminar } = {}) {
  const [puzzle, setPuzzle] = useState(null);
  const [partida, setPartida] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState(null);
  const [mensaje, setMensaje] = useState(null); // { tipo: 'ok' | 'error', texto }
  const [terminada, setTerminada] = useState(false);
  const [puesto, setPuesto] = useState(null); // puesto que devuelve el servidor al registrar el tiempo
  const [puntaje, setPuntaje] = useState(null); // ScoreResponse del backend ({ id, position, ... })
  const [guardando, setGuardando] = useState(false);
  const [guardado, setGuardado] = useState(false);
  const [yaJugado, setYaJugado] = useState(false); // ya terminó el Sudoku del día
  const [generando, setGenerando] = useState(false); // /dev: waiting for the new puzzle

  const onTerminarRef = useRef(onTerminar);
  onTerminarRef.current = onTerminar;

  // ---------------------------------------------------------- cargar / iniciar

  const cargarPuzzle = useCallback(async (opciones = {}) => {
    setCargando(true);
    setError(null);
    try {
      const dto = await obtenerPuzzleDelDia(opciones);
      setPuzzle(crearPuzzle(dto));
      // Si había una partida de otro puzzle (por ejemplo uno aleatorio de /dev), se descarta
      setPartida(null);
      setTerminada(false);
    } catch (e) {
      setError(e.message);
    } finally {
      setCargando(false);
    }
  }, []);

  /** Botón "Jugar": arranca el cronómetro. Si hay una partida a medias, la retoma. */
  const iniciarPartida = useCallback(() => {
    if (!puzzle) return;
    if (partida?.iniciada && !terminada) {
      setPartida((p) => ({ ...p, pausado: false }));
      return;
    }
    setPartida({ ...crearPartida(puzzle), iniciada: true });
    setTerminada(false);
    setGuardado(false);
    setPuntaje(null);
    setPuesto(null);
    setError(null);
    setMensaje(null);
  }, [puzzle, partida?.iniciada, terminada]);

  // ------------------------------------------------------------- cronómetro

  useEffect(() => {
    if (!partida?.iniciada || partida.pausado || terminada) return undefined;
    const id = setInterval(() => {
      setPartida((p) => (p && !p.pausado ? { ...p, segundos: p.segundos + 1 } : p));
    }, 1000);
    return () => clearInterval(id);
  }, [partida?.iniciada, partida?.pausado, terminada]);

  const pausar = useCallback(() => {
    setPartida((p) => (p && p.iniciada ? { ...p, pausado: true } : p));
  }, []);

  const alternarPausa = useCallback(() => {
    setPartida((p) => (editable(p) ? { ...p, pausado: !p.pausado } : p));
  }, []);

  // ---------------------------------------------------------------- tablero

  const seleccionar = useCallback((f, c) => {
    setPartida((p) => (editable(p) && !p.pausado ? seleccionarCelda(p, f, c) : p));
  }, []);

  const mover = useCallback((df, dc) => {
    setPartida((p) => (editable(p) && !p.pausado ? moverSeleccion(p, df, dc) : p));
  }, []);

  const ingresarNumero = useCallback(
    (n) => setPartida((p) => (editable(p) && puzzle ? colocarNumero(p, puzzle, n) : p)),
    [puzzle]
  );

  const borrar = useCallback(
    () => setPartida((p) => (editable(p) && puzzle ? borrarCelda(p, puzzle) : p)),
    [puzzle]
  );

  const alternarNotas = useCallback(() => {
    setPartida((p) => (editable(p) ? alternarModoNotas(p) : p));
  }, []);

  /** Botón "Revisar": marca conflictos y muestra un aviso. */
  const revisar = useCallback(() => {
    if (!partida) return;
    const { conflictos, resuelto } = revisarPartida(partida);
    setPartida((p) => ({ ...p, conflictos }));
    if (conflictos.length > 0) {
      setMensaje({
        tipo: 'error',
        texto: `Hay ${conflictos.length} casilla${conflictos.length > 1 ? 's' : ''} en conflicto.`,
      });
    } else if (!resuelto) {
      setMensaje({ tipo: 'ok', texto: 'Sin conflictos por ahora. ¡Sigue así!' });
    }
  }, [partida]);

  /**
   * Solo modo /dev (demos): pide la solución al Solver del backend (POST /puzzles/solve),
   * completa el tablero con ella y lo deja a la vista;
   * el Resultado se abre recién con terminar().
   * Sube el tiempo al mínimo que acepta el servidor para que el registro no falle.
   */
  const resolver = useCallback(async () => {
    if (!puzzle) return;
    let respuesta;
    try {
      respuesta = await resolverPuzzle(puzzle.inicial);
    } catch (e) {
      setMensaje({ tipo: 'error', texto: e.message });
      return;
    }
    if (!respuesta.solution) {
      setMensaje({ tipo: 'error', texto: 'El solver no encontró solución.' });
      return;
    }
    const solucion = aGrilla(respuesta.solution);
    setMensaje({ tipo: 'ok', texto: `Resuelto por el solver (${respuesta.trials} intentos).` });
    setPartida((p) =>
      editable(p) && p.iniciada && !p.pausado
        ? {
            ...resolverPartida(p, solucion),
            segundos: Math.max(p.segundos, SEGUNDOS_MINIMOS),
            resueltaConBoton: true,
          }
        : p
    );
  }, [puzzle]);

  /**
   * Solo modo /dev: pide un puzzle NUEVO al backend (GET /puzzles/random) y empieza
   * la partida con él. Sirve para mostrar que los puzzles y soluciones cambian.
   * Este puzzle no se guarda, así que su tiempo no va al ranking.
   */
  const regenerar = useCallback(async () => {
    // While the new puzzle arrives, the old one (the daily one) cannot be solved
    setGenerando(true);
    try {
      // Mantiene la dificultad del puzzle que se estaba jugando
      const dto = await obtenerPuzzleAleatorio({ dificultad: puzzle?.claveDificultad ?? DIFICULTAD });
      const nuevo = { ...crearPuzzle(dto), aleatorio: true };
      setPuzzle(nuevo);
      setPartida({ ...crearPartida(nuevo), iniciada: true });
      setTerminada(false);
      setGuardado(false);
      setPuntaje(null);
      setPuesto(null);
      setError(null);
      setMensaje({ tipo: 'ok', texto: 'Puzzle nuevo generado.' });
    } catch (e) {
      setMensaje({ tipo: 'error', texto: e.message });
    } finally {
      setGenerando(false);
    }
  }, [puzzle]);

  /** Botón "Terminar" (modo /dev): pasa del tablero resuelto a la pantalla de Resultado. */
  const terminar = useCallback(() => {
    if (terminada) onTerminarRef.current?.();
  }, [terminada]);

  // El aviso desaparece solo.
  useEffect(() => {
    if (!mensaje) return undefined;
    const id = setTimeout(() => setMensaje(null), 3000);
    return () => clearTimeout(id);
  }, [mensaje]);

  // ----------------------------------------------------------- fin de partida

  useEffect(() => {
    if (!partida?.iniciada || terminada) return;
    if (tableroLleno(partida.valores) && detectarConflictos(partida.valores).length === 0) {
      setTerminada(true);
      // El puzzle aleatorio de /dev no cuenta como el Sudoku del día
      if (!puzzle.aleatorio) {
        marcarTerminado(puzzle.fecha);
        setYaJugado(true);
      }
      // Resuelta con el botón /dev: el tablero sigue visible (bloqueado) hasta pulsar "Terminar".
      setPartida((p) =>
        p.resueltaConBoton
          ? { ...p, seleccion: null, bloqueada: true }
          : { ...p, pausado: true, seleccion: null }
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [partida?.valores]);

  /** Mira si el jugador ya terminó el Sudoku del día (en este navegador o en el servidor). */
  const comprobarSiYaJugo = useCallback(async () => {
    if (!puzzle || puzzle.aleatorio) {
      setYaJugado(false);
      return;
    }
    // La partida actual ya terminó, o el navegador recuerda que terminó hoy
    if (terminada || terminadoEnNavegador(puzzle.fecha)) {
      setYaJugado(true);
      return;
    }
    try {
      const score = await obtenerMiTiempo({
        fecha: puzzle.fecha,
        dificultad: puzzle.claveDificultad ?? DIFICULTAD,
      });
      setYaJugado(score !== null);
    } catch {
      setYaJugado(false);
    }
  }, [puzzle, terminada]);

  /** Registra el tiempo en el servidor (valida la grilla). Devuelve el ScoreResponse o null. */
  const registrarTiempo = useCallback(async () => {
    if (puntaje) return puntaje;
    if (!puzzle || !partida) return null;
    if (puzzle.aleatorio) {
      const aviso = 'Puzzle de prueba (/dev): no va al ranking. Usa el Sudoku del día para aparecer.';
      setError(aviso);
      setMensaje({ tipo: 'error', texto: aviso });
      return null;
    }
    // Sin cuenta se puede jugar, pero el tiempo no va al ranking
    if (!idJugador()) {
      setMensaje({ tipo: 'error', texto: 'Entra con tu cuenta para guardar el tiempo en el ranking.' });
      return null;
    }
    try {
      const respuesta = await enviarPuntaje({
        fecha: puzzle.fecha,
        dificultad: puzzle.claveDificultad ?? DIFICULTAD,
        segundos: partida.segundos,
        grilla: partida.valores,
      });
      setPuntaje(respuesta);
      setPuesto(respuesta.position ?? null);
      marcarTerminado(puzzle.fecha);
      // Se ve en el tablero del modo /dev, sin tener que ir al Resultado
      setMensaje({ tipo: 'ok', texto: `Tiempo guardado en el ranking (puesto ${respuesta.position}).` });
      return respuesta;
    } catch (e) {
      // 409: there was already a saved time for this daily Sudoku (happens when replaying on /dev).
      // Not an error: show the saved time, the ranking does not change.
      if (e.status === 409) {
        const anterior = await obtenerMiTiempo({
          fecha: puzzle.fecha,
          dificultad: puzzle.claveDificultad ?? DIFICULTAD,
        }).catch(() => null);
        if (anterior) {
          const repetido = { ...anterior, repetido: true };
          setPuntaje(repetido);
          setPuesto(anterior.position ?? null);
          setMensaje({
            tipo: 'ok',
            texto: `Ya tenías un tiempo guardado hoy (puesto ${anterior.position}). Este intento no cambia el ranking.`,
          });
          return repetido;
        }
      }
      setError(e.message);
      setMensaje({ tipo: 'error', texto: e.message });
      return null;
    }
  }, [puntaje, puzzle, partida]);

  // Al terminar: registra el tiempo (el servidor devuelve el puesto) y muestra el Resultado
  // (si se resolvió con el botón /dev, espera a que se pulse "Terminar").
  useEffect(() => {
    if (!terminada) return;
    setError(null);
    registrarTiempo();
    if (!partida?.resueltaConBoton) onTerminarRef.current?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [terminada]);

  /** Guarda la técnica elegida en el estado de la partida. */
  const elegirTecnica = useCallback((tecnica) => {
    setPartida((p) => (p ? { ...p, tecnica } : p));
  }, []);

  /** Guarda la técnica elegida (y el tiempo, si aún no se registró). Devuelve true si se guardó. */
  const guardarResultado = useCallback(async () => {
    if (guardado) return true;
    if (!partida?.tecnica) return false;
    setGuardando(true);
    setError(null);
    try {
      const registrado = await registrarTiempo();
      if (!registrado) return false;
      if (registrado.repetido) {
        setGuardado(true);
        return true;
      }
      await enviarTecnica({
        fecha: puzzle.fecha,
        idPuntaje: registrado.id,
        tecnica: claveApiTecnica(partida.tecnica),
      });
      setGuardado(true);
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setGuardando(false);
    }
  }, [guardado, partida, puzzle, registrarTiempo]);

  // ------------------------------------------------------------------ salida

  return {
    // estado
    puzzle,
    partida,
    cargando,
    error,
    mensaje,
    terminada,
    puesto,
    guardando,
    yaJugado,
    generando,
    // derivados
    faltantes: partida ? faltantesPorNumero(partida.valores) : Array(9).fill(9),
    // acciones
    cargarPuzzle,
    iniciarPartida,
    pausar,
    alternarPausa,
    seleccionar,
    mover,
    ingresarNumero,
    borrar,
    alternarNotas,
    revisar,
    resolver,
    regenerar,
    registrarTiempo,
    comprobarSiYaJugo,
    terminar,
    elegirTecnica,
    guardarResultado,
  };
}
