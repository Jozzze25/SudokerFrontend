// ============================================================================
// controllers/rankingController.js
// Coordina la carga del ranking diario y los cambios de filtro por técnica.
// El filtro lo aplica el servidor (GET /rankings/{fecha}?technique=...).
// Se usa como hook:  const ranking = useRankingController({ fecha, dificultad })
// ============================================================================

import { useCallback, useMemo, useRef, useState } from 'react';
import {
  FILTRO_TODAS,
  claveApiTecnica,
  contarPorTecnica,
  crearRanking,
  resumenRanking,
} from '../models/ranking.js';
import { hoyISO } from '../models/tablero.js';
import { obtenerRanking } from '../services/puzzleService.js';

export function useRankingController({ fecha, dificultad } = {}) {
  const [dto, setDto] = useState(null);
  const [filtro, setFiltro] = useState(FILTRO_TODAS);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState(null);
  const ultimaPeticion = useRef(0);

  const pedir = useCallback(
    async (nuevoFiltro) => {
      const id = ++ultimaPeticion.current;
      setCargando(true);
      setError(null);
      setFiltro(nuevoFiltro);
      try {
        const respuesta = await obtenerRanking({
          fecha: fecha ?? hoyISO(),
          dificultad: dificultad ?? undefined,
          tecnica: claveApiTecnica(nuevoFiltro),
        });
        if (id === ultimaPeticion.current) setDto(respuesta);
      } catch (e) {
        if (id === ultimaPeticion.current) setError(e.message);
      } finally {
        if (id === ultimaPeticion.current) setCargando(false);
      }
    },
    [fecha, dificultad]
  );

  /** Pide el ranking al servidor y reinicia el filtro a "Todas". */
  const cargar = useCallback(() => pedir(FILTRO_TODAS), [pedir]);

  /** El jugador toca un botón de filtro. */
  const cambiarFiltro = useCallback((nuevo) => pedir(nuevo), [pedir]);

  const filas = useMemo(() => crearRanking(dto), [dto]);
  const conteos = useMemo(() => contarPorTecnica(dto), [dto]);
  const resumen = useMemo(() => resumenRanking(dto), [dto]);

  return {
    filas,
    filtro,
    conteos,
    resumen,
    total: filas.length,
    cargando,
    error,
    cargar,
    cambiarFiltro,
  };
}
