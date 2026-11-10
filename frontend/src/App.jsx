import { useState } from 'react'
import Login from './views/Login.jsx'
import Prevendedor from './views/Prevendedor.jsx'
import Tracking from './views/Tracking.jsx'
import DashboardVendedor from './views/DashboardVendedor.jsx'
import Facturador from './views/Facturador.jsx'
import Despachador from './views/Despachador.jsx'
import Gerencia from './views/Gerencia.jsx'
import Clientes from './views/Clientes.jsx'

const NAV = [
  { id: 'prevendedor', label: 'Ruta del prevendedor' },
  { id: 'tracking', label: 'Tracking de rutas' },
  { id: 'dashboard', label: 'Dashboard vendedor' },
  { id: 'facturador', label: 'Prealisto y facturas' },
  { id: 'despachador', label: 'Despachador' },
  { id: 'gerencia', label: 'Gerencia' },
  { id: 'clientes', label: 'Clientes' },
]

const ROLES = [
  {
    id: 'prevendedor', icon: '📍', t: 'Prevendedor',
    d: 'Mapa con los clientes de la ruta del día, proforma y ticket de preventa.',
  },
  {
    id: 'tracking', icon: '🛰️', t: 'Oficina · Tracking',
    d: 'Dónde anda cada vendedor, cuánto lleva vendido y cuándo fue su última preventa.',
  },
  {
    id: 'facturador', icon: '🧾', t: 'Facturador',
    d: 'Prealisto consolidado por camión y facturas impresas de un solo clic.',
  },
  {
    id: 'despachador', icon: '🚚', t: 'Despachador',
    d: 'Entregas totales o parciales desde el celular y preliquidación automática.',
  },
  {
    id: 'gerencia', icon: '📊', t: 'Gerencia',
    d: 'Ventas del día por ruta, margen e incentivos con la regla del 80%.',
  },
]

const ROLE_VIEW = {
  prevendedor: 'prevendedor',
  tracking: 'tracking',
  facturador: 'facturador',
  despachador: 'despachador',
  gerencia: 'gerencia',
}

const VIEW_TITLE = {
  prevendedor: ['Ruta del viernes', 'APK del prevendedor — clientes, proforma y ticket'],
  tracking: ['Tracking de vendedores', 'Visitas, montos y hora de la última preventa por ruta'],
  dashboard: ['Dashboard del vendedor', 'Efectividad y avance de meta con filtro por fechas'],
  facturador: ['Prealisto y facturas en serie', 'Consolidado por camión e impresión de la ruta 1 a la 3'],
  despachador: ['Despachador', 'Entregas y preliquidación en vivo'],
  gerencia: ['Módulo gerencial', 'Ventas del día, margen e incentivos'],
  clientes: ['Clientes', 'Búsqueda y control de duplicados'],
}

const AUTH_KEY = 'cajina_auth'

export default function App() {
  const [usuario, setUsuario] = useState(
    () => JSON.parse(localStorage.getItem(AUTH_KEY) || 'null'),
  )
  const [role, setRole] = useState(null)
  const [view, setView] = useState('prevendedor')

  const loginOk = (u) => {
    localStorage.setItem(AUTH_KEY, JSON.stringify(u))
    setUsuario(u)
  }

  const salir = () => {
    localStorage.removeItem(AUTH_KEY)
    setUsuario(null)
    setRole(null)
  }

  const enter = (r) => {
    setRole(r)
    setView(ROLE_VIEW[r])
  }

  if (!usuario) return <Login onOk={loginOk} />

  if (!role) {
    return (
      <div className="main" style={{ margin: '0 auto' }}>
        <div className="landing">
          <img className="mark" src="/logotipo.png" alt="Comercial Cajina" />
          <h1>
            Comercial <span>Cajina</span>
          </h1>
          <p>
            Sistema de ventas, rutas y despacho para distribución de consumo masivo
            en Managua. Entre con un rol para ver la operación en vivo.
          </p>
          <div className="roles">
            {ROLES.map((r) => (
              <button key={r.id} className="rolecard" onClick={() => enter(r.id)}>
                <div className="ic">{r.icon}</div>
                <div className="t">{r.t}</div>
                <div className="d">{r.d}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    )
  }

  const [title, hint] = VIEW_TITLE[view] || ['', '']

  return (
    <div className="shell">
      <aside className="brandrail">
        <div className="logo">
          <img src="/logotipo.png" alt="" />
          <div>
            <div className="name">Comercial Cajina</div>
            <div className="sub">Consumo masivo · Managua</div>
          </div>
        </div>
        <nav>
          {NAV.map((n) => (
            <button
              key={n.id}
              className={view === n.id ? 'active' : ''}
              onClick={() => setView(n.id)}
            >
              {n.label}
            </button>
          ))}
        </nav>
        <div className="foot">Demo para presentación · datos de muestra</div>
      </aside>

      <div className="main">
        <div className="topbar">
          <div>
            <h1>{title}</h1>
            <p className="hint">{hint}</p>
          </div>
          <div className="rolepick" style={{ gap: 10 }}>
            <span style={{ color: 'var(--ink-soft)' }}>👤 {usuario.nombre}</span>
            <label className="rolepick">
              Entrar como:
              <select
                value={role}
                onChange={(e) => enter(e.target.value)}
              >
                {ROLES.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.t}
                  </option>
                ))}
              </select>
            </label>
            <button className="btn ghost sm" onClick={salir}>Salir</button>
          </div>
        </div>

        {view === 'prevendedor' && <Prevendedor />}
        {view === 'tracking' && <Tracking />}
        {view === 'dashboard' && <DashboardVendedor />}
        {view === 'facturador' && <Facturador />}
        {view === 'despachador' && <Despachador />}
        {view === 'gerencia' && <Gerencia />}
        {view === 'clientes' && <Clientes />}
      </div>
    </div>
  )
}
