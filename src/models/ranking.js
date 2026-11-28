// ============================================================================
// models/ranking.js
// Registros del ranking del día + filtro activo por técnica.
// Sin interfaz ni red: solo datos y cálculos.
// ============================================================================

export const TECNICAS = ['Candidatos', 'Eliminación', 'Prueba y error', 'Intuición'];
export const FILTRO_TODAS = 'Todas';
export const FILTROS = [FILTRO_TODAS, ...TECNICAS];

const normalizar = (t) =>
  String(t ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[\s_-]+/g, '');

const TECNICA_POR_CLAVE = {
  candidatos: 'Candidatos',
  candidates: 'Candidatos',
  eliminacion: 'Eliminación',
  elimination: 'Eliminación',
  pruebayerror: 'Prueba y error',
  trialanderror: 'Prueba y error',
  intuicion: 'Intuición',
  intuition: 'Intuición',
};

/** Convierte lo que mande el backend ("candidates", "prueba_y_error"...) al nombre que se muestra. */
export const nombreTecnica = (t) => TECNICA_POR_CLAVE[normalizar(t)] ?? t ?? '—';

/** Clave corta para el color de la etiqueta en CSS. */
export const slugTecnica = (t) =>
  ({
    Candidatos: 'candidatos',
    Eliminación: 'eliminacion',
    'Prueba y error': 'prueba',
    Intuición: 'intuicion',
  })[nombreTecnica(t)] ?? 'otra';

/** Valor del enum Technique del backend (core/models/types/technique.py). */
const CLAVE_API_TECNICA = {
  Candidatos: 'CANDIDATES',
  Eliminación: 'ELIMINATION',
  'Prueba y error': 'TRIAL_AND_ERROR',
  Intuición: 'INTUITION',
};

/** "Prueba y error" -> "TRIAL_AND_ERROR". Para "Todas" (o algo desconocido) devuelve undefined. */
export const claveApiTecnica = (t) => CLAVE_API_TECNICA[nombreTecnica(t)];

/** Un registro del ranking. */
export function crearRegistro(dto) {
  return {
    posicion: Number(dto.posicion ?? dto.position ?? 0),
    jugador: dto.jugador ?? dto.player ?? dto.username ?? 'anónimo',
    segundos: Number(dto.segundos ?? dto.time_seconds ?? dto.seconds ?? dto.time ?? 0),
    tecnica: nombreTecnica(dto.tecnica ?? dto.technique),
    esActual: Boolean(dto.esActual ?? dto.is_me ?? dto.is_current ?? false),
  };
}

/**
 * RankingResponse del backend -> registros. Se respeta la posición que calcula
 * el servidor (es global aunque la lista venga filtrada por técnica).
 */
export function crearRanking(dto) {
  const lista = Array.isArray(dto) ? dto : dto?.entries ?? [];
  return lista.map(crearRegistro).sort((a, b) => a.posicion - b.posicion || a.segundos - b.segundos);
}

/** { Todas: 12, Candidatos: 4, ... } para los números de los botones de filtro (technique_counts del backend). */
export function contarPorTecnica(dto) {
  const conteos = { [FILTRO_TODAS]: Number(dto?.total_players ?? 0) };
  for (const t of TECNICAS) conteos[t] = 0;
  Object.entries(dto?.technique_counts ?? {}).forEach(([clave, n]) => {
    const t = nombreTecnica(clave);
    if (t in conteos && t !== FILTRO_TODAS) conteos[t] += Number(n) || 0;
  });
  return conteos;
}

/** Datos del resumen superior: puesto, tiempo del jugador y mejor tiempo. */
export function resumenRanking(dto) {
  return {
    puesto: dto?.my_position ?? null,
    tiempo: dto?.my_time ?? null,
    mejorTiempo: dto?.best_time ?? null,
  };
}

export const formatearPuesto = (n) => (n == null ? '—' : `${n}.º`);
