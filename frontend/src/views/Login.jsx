import { useState } from 'react'
import { api } from '../api.js'

const icoUser = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" />
  </svg>
)
const icoLock = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="11" width="18" height="11" rx="2" />
    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </svg>
)
const icoEye = (off) => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
    <circle cx="12" cy="12" r="3" />
    {off && <line x1="2" y1="2" x2="22" y2="22" />}
  </svg>
)
const icoPin = (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" />
  </svg>
)
const icoRadar = (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="2" /><path d="M16.24 7.76a6 6 0 0 1 0 8.49" />
    <path d="M7.76 16.24a6 6 0 0 1 0-8.49" /><path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
    <path d="M4.93 19.07a10 10 0 0 1 0-14.14" />
  </svg>
)
const icoTruck = (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="1" y="4" width="14" height="12" rx="1" /><path d="M15 8h4l4 4v4h-8z" />
    <circle cx="6" cy="19" r="2" /><circle cx="18" cy="19" r="2" />
  </svg>
)

export default function Login({ onOk }) {
  const [usuario, setUsuario] = useState('')
  const [clave, setClave] = useState('')
  const [ver, setVer] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const entrar = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const r = await api.login(usuario, clave)
      onOk(r.usuario)
    } catch {
      setError('Usuario o contraseña incorrectos')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="loginwrap">
      <div className="loginpanel">
        <div className="loginbrand">
          <img src="/logotipo.png" alt="Comercial Cajina" />
          <h1>
            Comercial <span>Cajina</span>
          </h1>
          <p className="tag">Consumo masivo · Managua, Nicaragua</p>
          <ul className="feats">
            <li><i>{icoPin}</i> Preventa en campo con mapa de ruta</li>
            <li><i>{icoRadar}</i> Tracking de vendedores en vivo</li>
            <li><i>{icoTruck}</i> Despacho y preliquidación automática</li>
          </ul>
        </div>

        <div className="loginform">
          <h2>Iniciar sesión</h2>
          <p className="sub">Bienvenido de vuelta, ingrese sus credenciales</p>

          <form onSubmit={entrar}>
            <label className="fld">
              Usuario
              <div className="inp">
                <span className="ic">{icoUser}</span>
                <input
                  type="text"
                  autoFocus
                  autoComplete="username"
                  placeholder="admin"
                  value={usuario}
                  onChange={(e) => setUsuario(e.target.value)}
                />
              </div>
            </label>

            <label className="fld">
              Contraseña
              <div className="inp">
                <span className="ic">{icoLock}</span>
                <input
                  type={ver ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={clave}
                  onChange={(e) => setClave(e.target.value)}
                  style={{ paddingRight: 40 }}
                />
                <button
                  type="button"
                  className="eye"
                  onClick={() => setVer((v) => !v)}
                  title={ver ? 'Ocultar' : 'Ver'}
                >
                  {icoEye(ver)}
                </button>
              </div>
            </label>

            {error && <div className="alert warn" style={{ margin: '2px 0 0' }}>{error}</div>}

            <button className="btn loginbtn" type="submit" disabled={busy || !usuario || !clave}>
              {busy ? 'Verificando…' : 'Iniciar sesión'}
            </button>
          </form>

          <div className="loginfoot">Demo · usuario: <b>admin</b></div>
        </div>
      </div>
    </div>
  )
}
