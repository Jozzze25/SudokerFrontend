// ============================================================================
// controllers/authController.js
// Maneja la sesión: entrar, crear cuenta y salir.
// Se usa como hook:  const auth = useAuthController()
// ============================================================================

import { useState } from 'react';
import {
  cerrarSesion,
  iniciarSesion,
  registrarse,
  sesionActual,
} from '../services/puzzleService.js';

export function useAuthController() {
  // Si ya había una sesión guardada en el navegador, se usa directamente
  const [usuario, setUsuario] = useState(sesionActual());
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState(null);

  async function entrar(nombre, clave) {
    setCargando(true);
    setError(null);
    try {
      const sesion = await iniciarSesion({ usuario: nombre, clave });
      setUsuario(sesion);
    } catch (e) {
      setError(e.message);
    } finally {
      setCargando(false);
    }
  }

  async function crearCuenta(nombre, clave) {
    setCargando(true);
    setError(null);
    try {
      const sesion = await registrarse({ usuario: nombre, clave });
      setUsuario(sesion);
    } catch (e) {
      setError(e.message);
    } finally {
      setCargando(false);
    }
  }

  function salir() {
    cerrarSesion();
    setUsuario(null);
  }

  return { usuario, cargando, error, entrar, crearCuenta, salir };
}
