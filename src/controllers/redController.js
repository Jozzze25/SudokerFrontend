// ============================================================================
// controllers/redController.js
// Expone el registro de peticiones al backend para el panel de /dev.
// Se usa como hook:  const red = useRedController()
// ============================================================================

import { useEffect, useState } from 'react';
import { MODO_MOCK, suscribirRed } from '../services/puzzleService.js';

export function useRedController() {
  const [peticiones, setPeticiones] = useState([]);

  useEffect(() => suscribirRed(setPeticiones), []);

  return { peticiones, mock: MODO_MOCK };
}
