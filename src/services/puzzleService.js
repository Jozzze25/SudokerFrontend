// ============================================================================
// services/puzzleService.js
// ÚNICA capa del frontend que habla con el backend (FastAPI):
//   api/puzzle_router.py   -> /puzzles
//   api/ranking_router.py  -> /rankings
//   api/auth_router.py     -> /auth
// Las vistas y controladores NUNCA escriben URLs ni usan fetch directamente.
//
// Devuelve JSON "crudo". Quien lo convierte a objetos del dominio es models/.
// ============================================================================

const API_URL = (import.meta.env.VITE_API_URL ?? '/api').replace(/\/$/, '');
const USAR_MOCK = import.meta.env.VITE_USE_MOCK === 'true';

// Dificultad del Sudoku del día (igual para todos). En /dev se puede elegir otra
// desde el inicio; esta es solo la que se usa por defecto (EASY | MEDIUM | HARD).
export const DIFICULTAD = (import.meta.env.VITE_DIFFICULTY ?? 'MEDIUM').toUpperCase();

export const ENDPOINTS = {
  puzzleDiario: () => '/puzzles/daily',                          // GET   ?difficulty=
  puzzlePorFecha: (fecha) => `/puzzles/${fecha}`,               // GET   ?difficulty=
  puzzleAleatorio: () => '/puzzles/random',                     // GET   ?difficulty=  (solo /dev)
  resolver: () => '/puzzles/solve',                             // POST  { grid }
  puntajes: (fecha) => `/rankings/${fecha}/scores`,             // POST  { player_id, username, difficulty, time_seconds, grid }
  tecnica: (fecha, id) => `/rankings/${fecha}/scores/${id}`,    // PATCH { player_id, technique }
  ranking: (fecha) => `/rankings/${fecha}`,                     // GET   ?difficulty=&technique=&player_id=
  miTiempo: (fecha, id) => `/rankings/${fecha}/players/${id}`,   // GET   ?difficulty=
  historial: (id) => `/rankings/players/${id}/history`,          // GET
  registro: () => '/auth/register',                             // POST  { username, password }
  login: () => '/auth/login',                                   // POST  { username, password }
};

// ---------------------------------------------------------------- sesión
// Al entrar, el backend devuelve { id, username, token } y se guarda en el navegador.
// El id del usuario es el player_id que se manda al ranking.

const CLAVE_SESION = 'sudoker.sesion';

export function sesionActual() {
  try {
    return JSON.parse(localStorage.getItem(CLAVE_SESION));
  } catch {
    return null;
  }
}

function guardarSesion(sesion) {
  localStorage.setItem(CLAVE_SESION, JSON.stringify(sesion));
}

export function cerrarSesion() {
  localStorage.removeItem(CLAVE_SESION);
}

export function idJugador() {
  const sesion = sesionActual();
  return sesion ? String(sesion.id) : null;
}

function nombreJugador() {
  const sesion = sesionActual();
  return sesion ? sesion.username : null;
}

// -------------------------------------------------- registro de red (/dev)
// Guarda las últimas peticiones (método, ruta, estado, tiempo) para el panel de /dev.

export const MODO_MOCK = USAR_MOCK;
const MAX_REGISTROS = 20;
const registroRed = [];
const oyentesRed = new Set();
let siguienteId = 1;

/** Avisa al oyente con la lista actual y cada vez que cambia. Devuelve la función para desuscribirse. */
export function suscribirRed(oyente) {
  oyentesRed.add(oyente);
  oyente(registroRed.slice());
  return () => oyentesRed.delete(oyente);
}

function anotarRed(entrada) {
  registroRed.unshift({ id: siguienteId++, hora: new Date(), ...entrada });
  registroRed.length = Math.min(registroRed.length, MAX_REGISTROS);
  oyentesRed.forEach((oyente) => oyente(registroRed.slice()));
}

// ------------------------------------------------------------------ fetch base

async function peticion(ruta, { metodo = 'GET', cuerpo, params } = {}) {
  const url = new URL(API_URL + ruta, window.location.origin);
  Object.entries(params ?? {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v);
  });
  const inicio = performance.now();
  const anotar = (estado, detalle = '') =>
    anotarRed({
      metodo,
      ruta: ruta + url.search,
      estado,
      ok: typeof estado === 'number' && estado < 400,
      ms: Math.round(performance.now() - inicio),
      detalle,
    });

  let respuesta;
  try {
    respuesta = await fetch(url, {
      method: metodo,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    });
  } catch {
    anotar('sin conexión', `No se pudo conectar con ${url.origin}`);
    throw new Error('No se pudo conectar con el servidor.');
  }

  if (!respuesta.ok) {
    let detalle = '';
    try {
      const j = await respuesta.json();
      detalle = typeof j.detail === 'string' ? j.detail : '';
    } catch {
      /* sin cuerpo JSON */
    }
    anotar(respuesta.status, detalle);
    const error = new Error(detalle || `Error del servidor (${respuesta.status}).`);
    error.status = respuesta.status;
    throw error;
  }
  anotar(respuesta.status);
  return respuesta.json();
}

// ----------------------------------------------------------------- API pública

/** Pide el puzzle diario. Si no se indica fecha, el backend usa la de hoy. */
export function obtenerPuzzleDelDia({ fecha, dificultad = DIFICULTAD } = {}) {
  if (USAR_MOCK) return mock.puzzle(fecha, dificultad);
  const ruta = fecha ? ENDPOINTS.puzzlePorFecha(fecha) : ENDPOINTS.puzzleDiario();
  return peticion(ruta, { params: { difficulty: dificultad } });
}

/**
 * Tiempo del usuario con sesión para ese día, o null si todavía no lo jugó.
 * Sirve para saber si ya resolvió el Sudoku del día.
 */
export async function obtenerMiTiempo({ fecha, dificultad = DIFICULTAD }) {
  const id = idJugador();
  if (!id) return null;
  if (USAR_MOCK) return mock.miTiempo();
  try {
    return await peticion(ENDPOINTS.miTiempo(fecha, id), { params: { difficulty: dificultad } });
  } catch (e) {
    // 404 = todavía no jugó ese día
    if (e.status === 404) return null;
    throw e;
  }
}

// Los invitados no tienen tiempo en el servidor, así que se recuerda en el navegador
// la fecha del último Sudoku terminado (uno por usuario o "invitado").
function claveTerminado() {
  return `sudoker.terminado.${idJugador() ?? 'invitado'}`;
}

export function marcarTerminado(fecha) {
  localStorage.setItem(claveTerminado(), fecha);
}

export function terminadoEnNavegador(fecha) {
  return localStorage.getItem(claveTerminado()) === fecha;
}

/**
 * Todos los tiempos guardados del usuario con sesión, del más nuevo al más viejo.
 * Devuelve [{ id, username, puzzle_date, difficulty, time_seconds, technique, position }].
 */
export function obtenerHistorial() {
  if (USAR_MOCK) return mock.historial();
  return peticion(ENDPOINTS.historial(idJugador()));
}

/** Pide un puzzle nuevo cada vez (no se guarda). Solo para el modo /dev. */
export function obtenerPuzzleAleatorio({ dificultad = DIFICULTAD } = {}) {
  if (USAR_MOCK) return mock.puzzleAleatorio(dificultad);
  return peticion(ENDPOINTS.puzzleAleatorio(), { params: { difficulty: dificultad } });
}

/** Crea la cuenta y deja la sesión iniciada. Devuelve { id, username, token }. */
export async function registrarse({ usuario, clave }) {
  const cuerpo = { username: usuario, password: clave };
  const sesion = USAR_MOCK
    ? await mock.sesion(usuario)
    : await peticion(ENDPOINTS.registro(), { metodo: 'POST', cuerpo });
  guardarSesion(sesion);
  return sesion;
}

/** Inicia sesión con una cuenta que ya existe. Devuelve { id, username, token }. */
export async function iniciarSesion({ usuario, clave }) {
  const cuerpo = { username: usuario, password: clave };
  const sesion = USAR_MOCK
    ? await mock.sesion(usuario)
    : await peticion(ENDPOINTS.login(), { metodo: 'POST', cuerpo });
  guardarSesion(sesion);
  return sesion;
}

/**
 * Resuelve una grilla con el Solver del backend (0 = vacío).
 * Devuelve { solution, solutions_count, trials, unique }.
 */
export function resolverPuzzle(grilla) {
  if (USAR_MOCK) return mock.resolver();
  return peticion(ENDPOINTS.resolver(), { metodo: 'POST', cuerpo: { grid: grilla } });
}

/**
 * Registra el tiempo de la partida. El backend valida la grilla contra la solución.
 * Devuelve { id, username, puzzle_date, difficulty, time_seconds, technique, position }.
 */
export function enviarPuntaje({ fecha, dificultad = DIFICULTAD, segundos, grilla, idPuzzleAleatorio = null }) {
  const cuerpo = {
    player_id: idJugador(),
    username: nombreJugador(),
    difficulty: dificultad,
    time_seconds: segundos,
    grid: grilla,
  };
  // Random /dev puzzle: the backend checks the grid against that puzzle
  if (idPuzzleAleatorio !== null) cuerpo.random_puzzle_id = idPuzzleAleatorio;
  if (USAR_MOCK) return mock.guardar(fecha, cuerpo);
  return peticion(ENDPOINTS.puntajes(fecha), { metodo: 'POST', cuerpo });
}

/** Guarda la técnica (CANDIDATES | ELIMINATION | TRIAL_AND_ERROR | INTUITION) de un puntaje ya registrado. */
export function enviarTecnica({ fecha, idPuntaje, tecnica }) {
  const cuerpo = { player_id: idJugador(), technique: tecnica };
  if (USAR_MOCK) return mock.tecnica(idPuntaje, cuerpo);
  return peticion(ENDPOINTS.tecnica(fecha, idPuntaje), { metodo: 'PATCH', cuerpo });
}

/**
 * Consulta el ranking del día. Devuelve
 * { date, difficulty, total_players, best_time, my_position, my_time, technique_counts, entries }.
 */
export function obtenerRanking({ fecha, dificultad = DIFICULTAD, tecnica } = {}) {
  const params = { difficulty: dificultad, technique: tecnica, player_id: idJugador() };
  if (USAR_MOCK) return mock.ranking(params);
  return peticion(ENDPOINTS.ranking(fecha), { params });
}

// ============================================================================
// MOCK — datos de prueba para trabajar sin backend (VITE_USE_MOCK=true).
// Devuelve las mismas formas JSON que la API real.
// ============================================================================

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

// Un Sudoku completo válido; cada día se re-etiquetan los dígitos y se eligen otras pistas.
const BASE = [
  '534678912', '672195348', '198342567',
  '859761423', '426853791', '713924856',
  '961537284', '287419635', '345286179',
].join('');

function generador(semilla) {
  let s = semilla >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mezclar(lista, azar) {
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const aMatriz = (texto) =>
  Array.from({ length: 9 }, (_, f) => Array.from({ length: 9 }, (_, c) => Number(texto[f * 9 + c])));

function puzzleDePrueba(fecha, dificultad) {
  const dia = fecha ?? new Date().toISOString().slice(0, 10);
  const azar = generador(Number(dia.replace(/-/g, '')));
  const mapa = mezclar(['1', '2', '3', '4', '5', '6', '7', '8', '9'], azar);
  const solucion = [...BASE].map((d) => mapa[Number(d) - 1]).join('');
  const conservar = new Set(mezclar([...Array(81).keys()], azar).slice(0, 29));
  const inicial = [...solucion].map((d, i) => (conservar.has(i) ? d : '0')).join('');
  return {
    date: dia,
    difficulty: dificultad,
    initial_grid: aMatriz(inicial),
    solution_grid: aMatriz(solucion),
    trials: 0,
  };
}

const OTROS = [
  ['kumo_azul', 298, 'CANDIDATES'],
  ['valeria.r', 321, 'ELIMINATION'],
  ['tetsu88', 347, 'CANDIDATES'],
  ['mateo_sdk', 370, 'TRIAL_AND_ERROR'],
  ['hana.lima', 393, 'ELIMINATION'],
  ['pixelgato', 479, 'INTUITION'],
  ['rodri.q', 545, 'ELIMINATION'],
  ['yuzu_tea', 570, 'TRIAL_AND_ERROR'],
  ['camila.dev', 612, 'CANDIDATES'],
  ['onigiri42', 708, 'INTUITION'],
  ['andresito', 782, 'TRIAL_AND_ERROR'],
].map(([username, time_seconds, technique], i) => ({
  id: i + 1,
  player_id: `mock-${i}`,
  username,
  time_seconds,
  technique,
}));

let miPuntaje = null;

const todos = () => (miPuntaje ? [...OTROS, miPuntaje] : [...OTROS]);
const posicionDe = (seg) => 1 + todos().filter((p) => p.time_seconds < seg).length;

const mock = {
  async puzzle(fecha, dificultad) {
    await esperar(300);
    return puzzleDePrueba(fecha, dificultad);
  },
  async puzzleAleatorio(dificultad) {
    await esperar(300);
    const dia = Math.floor(Math.random() * 28) + 1;
    const puzzle = puzzleDePrueba(`2000-01-${String(dia).padStart(2, '0')}`, dificultad);
    return { ...puzzle, date: new Date().toISOString().slice(0, 10) };
  },
  async miTiempo() {
    await esperar(100);
    return miPuntaje;
  },
  async historial() {
    await esperar(200);
    return miPuntaje ? [{ ...miPuntaje, puzzle_date: new Date().toISOString().slice(0, 10), difficulty: DIFICULTAD, position: 1 }] : [];
  },
  async sesion(usuario) {
    await esperar(200);
    return { id: 1, username: usuario, token: 'mock' };
  },
  async resolver() {
    await esperar(200);
    return { solution: puzzleDePrueba().solution_grid, solutions_count: 1, trials: 0, unique: true };
  },
  async guardar(fecha, { player_id, username, difficulty, time_seconds }) {
    await esperar(300);
    miPuntaje = { id: 99, player_id, username, time_seconds, technique: null };
    return {
      id: 99,
      username,
      puzzle_date: fecha,
      difficulty,
      time_seconds,
      technique: null,
      position: posicionDe(time_seconds),
    };
  },
  async tecnica(id, { technique }) {
    await esperar(200);
    if (miPuntaje) miPuntaje.technique = technique;
    return { ...miPuntaje, position: posicionDe(miPuntaje?.time_seconds ?? 0) };
  },
  async ranking({ difficulty, technique, player_id }) {
    await esperar(300);
    const conPosicion = todos()
      .sort((a, b) => a.time_seconds - b.time_seconds)
      .map((p) => ({ ...p, position: posicionDe(p.time_seconds) }));
    const yo = conPosicion.find((p) => p.player_id === player_id);
    const conteos = { CANDIDATES: 0, ELIMINATION: 0, TRIAL_AND_ERROR: 0, INTUITION: 0 };
    conPosicion.forEach((p) => p.technique && (conteos[p.technique] += 1));
    return {
      date: new Date().toISOString().slice(0, 10),
      difficulty,
      total_players: conPosicion.length,
      best_time: conPosicion[0]?.time_seconds ?? null,
      my_position: yo?.position ?? null,
      my_time: yo?.time_seconds ?? null,
      technique_counts: conteos,
      entries: conPosicion
        .filter((p) => !technique || p.technique === technique)
        .slice(0, 12)
        .map((p) => ({
          position: p.position,
          username: p.username,
          time_seconds: p.time_seconds,
          technique: p.technique,
          is_me: p.player_id === player_id,
        })),
    };
  },
};
