// ============================================================================
// App.jsx
// Punto de unión: crea los controladores y decide qué vista mostrar.
// No usa librería de rutas: con 4 pantallas basta un estado simple.
// Se puede jugar sin cuenta; el Login se abre desde el botón del header o del Resultado.
// ============================================================================

import { useEffect, useState } from 'react';
import { useAuthController } from './controllers/authController.js';
import { useGameController } from './controllers/gameController.js';
import { useHistorialController } from './controllers/historialController.js';
import { useRedController } from './controllers/redController.js';
import { useRankingController } from './controllers/rankingController.js';
import Historial from './views/Historial.jsx';
import Home from './views/Home.jsx';
import Login from './views/Login.jsx';
import Game from './views/Game.jsx';
import Result from './views/Result.jsx';
import Ranking from './views/Ranking.jsx';

// Ruta /dev: igual que la app, pero el juego muestra los botones "Resolver" y "Nuevo puzzle" (para demos).
// En GitHub Pages la app vive en /SudokerFrontend/, así que se quita esa base antes de comparar.
const RUTA = window.location.pathname.slice(import.meta.env.BASE_URL.length - 1);
const MODO_DEV = RUTA.replace(/\/+$/, '') === '/dev';

export default function App() {
  const [pantalla, setPantalla] = useState('home'); // 'home' | 'game' | 'result' | 'ranking' | 'login' | 'historial'
  const [volverA, setVolverA] = useState('home'); // pantalla a la que se vuelve después del Login

  const auth = useAuthController();
  const game = useGameController({ onTerminar: () => setPantalla('result') });
  const historial = useHistorialController();
  const red = useRedController();
  const ranking = useRankingController({
    fecha: game.puzzle?.fecha,
    dificultad: game.puzzle?.claveDificultad,
  });

  // Al abrir la app se pide el puzzle del día (para la vista previa del inicio).
  useEffect(() => {
    game.cargarPuzzle();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cuando el Login sale bien, se vuelve a la pantalla de antes.
  // Si ya había terminado la partida como invitado, su tiempo se guarda ahora.
  useEffect(() => {
    if (pantalla === 'login' && auth.usuario) setPantalla(volverA);
    if (auth.usuario && game.terminada) game.registrarTiempo();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth.usuario]);

  // Cada vez que cambia el puzzle o la sesión, se mira si ya jugó el Sudoku del día
  useEffect(() => {
    game.comprobarSiYaJugo();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.puzzle, auth.usuario]);

  const abrirLogin = (desde) => {
    game.pausar();
    setVolverA(desde);
    setPantalla('login');
  };

  const irInicio = () => {
    game.pausar();
    // Coming back from a random /dev puzzle reloads the daily one (same difficulty)
    if (game.puzzle?.aleatorio) game.cargarPuzzle({ dificultad: game.puzzle.claveDificultad });
    setPantalla('home');
  };

  const salir = () => {
    game.pausar();
    auth.salir();
    setPantalla('home');
  };

  const irRanking = () => {
    game.pausar();
    ranking.cargar();
    setPantalla('ranking');
  };

  const irHistorial = () => {
    game.pausar();
    historial.cargar();
    setPantalla('historial');
  };

  // Solo /dev: carga el Sudoku del día con otra dificultad (descarta la partida a medias)
  const cambiarDificultad = (dificultad) => {
    game.cargarPuzzle({ dificultad });
  };

  const jugar = () => {
    game.iniciarPartida();
    setPantalla('game');
  };

  const verRankingTrasGuardar = async () => {
    // Sin cuenta no hay nada que guardar, solo se muestra el ranking
    if (!auth.usuario) {
      irRanking();
      return;
    }
    const ok = await game.guardarResultado();
    if (ok) irRanking();
  };

  switch (pantalla) {
    case 'login':
      return (
        <Login
          cargando={auth.cargando}
          error={auth.error}
          onEntrar={auth.entrar}
          onCrearCuenta={auth.crearCuenta}
          onVolver={() => setPantalla(volverA)}
        />
      );
    case 'game':
      return (
        <Game
          puzzle={game.puzzle}
          partida={game.partida}
          faltantes={game.faltantes}
          mensaje={game.mensaje}
          onSeleccionar={game.seleccionar}
          onMover={game.mover}
          onNumero={game.ingresarNumero}
          onBorrar={game.borrar}
          onNotas={game.alternarNotas}
          onPausa={game.alternarPausa}
          onRevisar={game.revisar}
          onResolver={MODO_DEV ? game.resolver : undefined}
          onRegenerar={MODO_DEV ? game.regenerar : undefined}
          red={MODO_DEV ? red : undefined}
          generando={game.generando}
          onTerminar={game.terminar}
          onInicio={irInicio}
        />
      );
    case 'result':
      return (
        <Result
          puzzle={game.puzzle}
          partida={game.partida}
          puesto={game.puesto}
          guardando={game.guardando}
          error={game.error}
          usuario={auth.usuario}
          onElegirTecnica={game.elegirTecnica}
          onVerRanking={verRankingTrasGuardar}
          onInicio={irInicio}
          onEntrar={() => abrirLogin('result')}
        />
      );
    case 'historial':
      // Si cerró sesión, ya no hay historial que mostrar
      if (!auth.usuario) return null;
      return <Historial usuario={auth.usuario} historial={historial} onInicio={irInicio} />;
    case 'ranking':
      return <Ranking puzzle={game.puzzle} ranking={ranking} onInicio={irInicio} />;
    default:
      return (
        <Home
          puzzle={game.puzzle}
          cargando={game.cargando}
          error={game.error}
          usuario={auth.usuario}
          yaJugado={!MODO_DEV && game.yaJugado}
          onCambiarDificultad={MODO_DEV ? cambiarDificultad : undefined}
          onJugar={jugar}
          onVerRanking={irRanking}
          onVerHistorial={irHistorial}
          onReintentar={() => game.cargarPuzzle()}
          onEntrar={() => abrirLogin('home')}
          onSalir={salir}
        />
      );
  }
}
