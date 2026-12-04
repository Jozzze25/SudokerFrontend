// ============================================================================
// views/Home.jsx — Inicio: Sudoku del día
// Solo muestra información y dispara eventos (Jugar / Ranking).
// ============================================================================

import { formatearFechaLarga } from '../models/tablero.js';
import { BarraDificultad, Icono, Logo, MiniTablero, Mochi } from './Compartido.jsx';

// El inicio no muestra las pistas: si no, se podría resolver antes de que corra el reloj
const GRILLA_VACIA = Array.from({ length: 9 }, () => Array(9).fill(0));

// Opciones del selector de dificultad de /dev (valor del backend -> texto)
const OPCIONES_DIFICULTAD = [
  { valor: 'EASY', texto: 'Fácil' },
  { valor: 'MEDIUM', texto: 'Media' },
  { valor: 'HARD', texto: 'Difícil' },
];

export default function Home({ puzzle, cargando, error, usuario, yaJugado, onCambiarDificultad, onJugar, onVerRanking, onVerHistorial, onReintentar, onEntrar, onSalir }) {
  return (
    <div className="pantalla home">
      <header className="home-top">
        <Logo />
        <div className="home-usuario">
          {usuario && <span className="etiqueta">Hola, {usuario.username}</span>}
          <button className="btn btn-claro btn-chico" onClick={onVerRanking}>
            <Icono nombre="trofeo" size={18} /> Ranking de hoy
          </button>
          {usuario && (
            <button className="btn btn-claro btn-chico" onClick={onVerHistorial}>
              <Icono nombre="reloj" size={18} /> Mi historial
            </button>
          )}
          {usuario ? (
            <button className="btn btn-claro btn-chico" onClick={onSalir}>
              Salir
            </button>
          ) : (
            <button className="btn btn-naranja btn-chico" onClick={onEntrar}>
              Entrar / Registrarse
            </button>
          )}
        </div>
      </header>

      <main className="home-hero">
        <section className="home-izq">
          {puzzle && (
            <span className="chip chip-fecha">
              <Icono nombre="calendario" size={18} /> {formatearFechaLarga(puzzle.fecha)}
            </span>
          )}

          <h1 className="titulo-grande">Sudoker</h1>
          <h2 className="subtitulo">Sudoku del día</h2>
          <p className="lema">Un Sudoku nuevo cada día, igual para todos.</p>

          <div className="card dificultad-card">
            <div className="dificultad-fila">
              <span className="etiqueta">Dificultad de hoy</span>
              <span className="chip chip-oscuro">{puzzle ? puzzle.dificultad : '…'}</span>
            </div>
            <BarraDificultad nivel={puzzle ? puzzle.nivel : 0} />

            {onCambiarDificultad && (
              <div className="selector-dificultad" role="radiogroup" aria-label="Elegir dificultad (/dev)">
                {OPCIONES_DIFICULTAD.map((op) => (
                  <button
                    key={op.valor}
                    role="radio"
                    aria-checked={puzzle?.claveDificultad === op.valor}
                    className={`filtro ${puzzle?.claveDificultad === op.valor ? 'activo' : ''}`}
                    onClick={() => onCambiarDificultad(op.valor)}
                    disabled={cargando}
                  >
                    {op.texto}
                  </button>
                ))}
              </div>
            )}
          </div>

          {yaJugado ? (
            <div className="card ya-jugado" role="status">
              <Mochi size={56} />
              <div>
                <strong>¡Ya resolviste el Sudoku de hoy! 🍵</strong>
                <p>
                  Buen trabajo. Prepárate un tecito, descansa la mente y vuelve mañana:
                  habrá un Sudoku nuevo esperándote.
                </p>
                <button className="btn btn-amarillo btn-chico" onClick={onVerRanking}>
                  <Icono nombre="trofeo" size={18} /> Ver cómo te fue en el ranking
                </button>
              </div>
            </div>
          ) : (
            <div className="jugar-fila">
              <button className="btn btn-naranja btn-grande" onClick={onJugar} disabled={!puzzle}>
                <Icono nombre="play" size={22} /> Jugar
              </button>
              <span className="nota-chica">El reloj empieza al entrar</span>
            </div>
          )}

          {cargando && <p className="estado">Cargando el Sudoku de hoy…</p>}
          {error && (
            <p className="estado estado-error" role="alert">
              {error}{' '}
              <button className="enlace" onClick={onReintentar}>
                Reintentar
              </button>
            </p>
          )}
        </section>

        <section className="home-der">
          <div className="card tablero-card">
            <span className="cinta cinta-amarilla" />
            <span className="cinta cinta-verde" />
            <div className="tablero-card-top">
              <strong>Tablero de hoy</strong>
              {puzzle && <span className="nota-chica">{puzzle.pistas} pistas</span>}
            </div>
            <div className="mini-oculto">
              <MiniTablero grilla={GRILLA_VACIA} />
              <span className="mini-candado">
                <Icono nombre="candado" size={22} /> Se revela al pulsar Jugar
              </span>
            </div>
            <span className="sello-sudoku">
              数<br />独
            </span>
          </div>

          <div className="mochi-fila">
            <Mochi size={74} />
            <div className="burbuja">
              <span className="burbuja-nombre">Mochi</span>
              {puzzle
                ? `¡Hoy toca uno de dificultad ${puzzle.dificultad.toLowerCase()}! ¿Lo resuelves antes que nadie?`
                : '¡Preparando el reto de hoy!'}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
