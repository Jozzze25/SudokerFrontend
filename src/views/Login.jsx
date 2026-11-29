// ============================================================================
// views/Login.jsx — Entrar o crear cuenta
// Solo muestra el formulario y dispara eventos (onEntrar / onCrearCuenta / onVolver).
// ============================================================================

import { useState } from 'react';
import { Icono, Logo } from './Compartido.jsx';

export default function Login({ cargando, error, onEntrar, onCrearCuenta, onVolver }) {
  const [nombre, setNombre] = useState('');
  const [clave, setClave] = useState('');
  const [modoRegistro, setModoRegistro] = useState(false);

  function enviar(e) {
    e.preventDefault();
    if (modoRegistro) {
      onCrearCuenta(nombre.trim(), clave);
    } else {
      onEntrar(nombre.trim(), clave);
    }
  }

  return (
    <div className="pantalla login">
      <header className="home-top">
        <Logo />
        <button className="btn btn-claro btn-chico" onClick={onVolver}>
          <Icono nombre="atras" size={18} /> Volver
        </button>
      </header>

      <form className="card login-card" onSubmit={enviar}>
        <h1 className="subtitulo">{modoRegistro ? 'Crear cuenta' : 'Entrar'}</h1>

        <label className="campo">
          <span className="etiqueta">Usuario</span>
          <input
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            minLength={3}
            maxLength={30}
            autoComplete="username"
            required
          />
        </label>

        <label className="campo">
          <span className="etiqueta">Contraseña</span>
          <input
            type="password"
            value={clave}
            onChange={(e) => setClave(e.target.value)}
            minLength={4}
            maxLength={100}
            autoComplete={modoRegistro ? 'new-password' : 'current-password'}
            required
          />
        </label>

        <button className="btn btn-naranja" type="submit" disabled={cargando}>
          {cargando ? 'Cargando…' : modoRegistro ? 'Crear cuenta' : 'Entrar'}
        </button>

        {error && (
          <p className="estado estado-error" role="alert">
            {error}
          </p>
        )}

        <button className="enlace" type="button" onClick={() => setModoRegistro(!modoRegistro)}>
          {modoRegistro ? '¿Ya tienes cuenta? Entra' : '¿No tienes cuenta? Créala'}
        </button>
      </form>
    </div>
  );
}
