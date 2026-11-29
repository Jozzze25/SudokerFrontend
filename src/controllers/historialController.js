// ============================================================================
// controllers/historialController.js
// Pide al servidor todos los tiempos guardados del usuario.
// Se usa como hook:  const historial = useHistorialController()
// ============================================================================

import { useState } from 'react';
import { obtenerHistorial } from '../services/puzzleService.js';

export function useHistorialController() {
  const [registros, setRegistros] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState(null);

  async function cargar() {
    setCargando(true);
    setError(null);
    try {
      const lista = await obtenerHistorial();
      setRegistros(lista);
    } catch (e) {
      setError(e.message);
    } finally {
      setCargando(false);
    }
  }

  return { registros, cargando, error, cargar };
}
