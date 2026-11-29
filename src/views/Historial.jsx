// ============================================================================
// views/Historial.jsx — Mis tiempos
// Lista todos los tiempos guardados del usuario (uno por día y dificultad).
// ============================================================================

import { formatearFechaMedia, formatearTiempo } from '../models/tablero.js';
import { formatearPuesto, nombreTecnica } from '../models/ranking.js';
import { Icono, Logo } from './Compartido.jsx';

const DIFICULTADES = { EASY: 'Fácil', MEDIUM: 'Media', HARD: 'Difícil' };

export default function Historial({ usuario, historial, onInicio }) {
  const { registros, cargando, error, cargar } = historial;

  return (
    <div className="pantalla historial">
      <header className="ranking-top">
        <Logo />
        <button className="btn btn-claro btn-chico" onClick={onInicio}>
          <Icono nombre="casa" size={18} /> Inicio
        </button>
      </header>

      <div className="ranking-cabecera">
        <div>
          <h1 className="titulo-ranking">Mi historial</h1>
          <span className="chip">{usuario.username}</span>
        </div>
      </div>

      <section className="card tabla tabla-historial" role="table" aria-label="Mis tiempos">
        <div className="fila cabecera" role="row">
          <span role="columnheader">Fecha</span>
          <span role="columnheader">Dificultad</span>
          <span role="columnheader">Tiempo</span>
          <span role="columnheader">Técnica</span>
          <span role="columnheader">Puesto</span>
        </div>

        {cargando && <p className="estado">Cargando historial…</p>}
        {error && (
          <p className="estado estado-error" role="alert">
            {error}{' '}
            <button className="enlace" onClick={cargar}>
              Reintentar
            </button>
          </p>
        )}
        {!cargando && !error && registros.length === 0 && (
          <p className="estado">Todavía no guardaste ningún tiempo. ¡Juega el Sudoku del día!</p>
        )}

        {registros.map((r) => (
          <div key={r.id} className="fila" role="row">
            <span role="cell">{formatearFechaMedia(r.puzzle_date)}</span>
            <span role="cell">{DIFICULTADES[r.difficulty] ?? r.difficulty}</span>
            <span role="cell" className="col-tiempo">{formatearTiempo(r.time_seconds)}</span>
            <span role="cell">{nombreTecnica(r.technique)}</span>
            <span role="cell" className="pos-num">{formatearPuesto(r.position)}</span>
          </div>
        ))}
      </section>
    </div>
  );
}
