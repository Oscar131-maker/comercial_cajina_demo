import { useEffect, useMemo, useState } from 'react'
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet'
import L from 'leaflet'
import { api } from '../api.js'
import { cs, pct } from '../format.js'
import { exportExcel } from '../excel.js'
import { geometriaCalle } from '../rutas.js'

// Colores por ruta para las polilíneas del recorrido
const COLORES = ['#01337a', '#41b61a', '#7a3df0', '#e07b00', '#0f8fa3', '#c2256e', '#5c6b1f']

// Semáforo según horas sin preventa: <1 verde, <3 ámbar, ≥3 rojo
function semaforo(h) {
  if (h >= 3) return '#d64545'
  if (h >= 1) return '#e0a100'
  return '#41b61a'
}

function haceTxt(h) {
  const horas = Math.floor(h)
  const mins = Math.round((h - horas) * 60)
  if (horas === 0) return `hace ${mins} min`
  if (mins === 0) return `hace ${horas} h`
  return `hace ${horas} h ${mins} min`
}

function vIcon(v) {
  const color = semaforo(v.horas_sin_preventa)
  return L.divIcon({
    className: '',
    html: `<div style="width:30px;height:30px;border-radius:50% 50% 50% 4px;
      background:${color};border:2px solid #fff;display:flex;align-items:center;
      justify-content:center;color:#fff;font-size:12px;font-weight:700;
      transform:rotate(-45deg);box-shadow:0 2px 8px rgba(0,0,0,.4);font-family:Poppins">
      <span style="transform:rotate(45deg)">${v.ruta.replace('Ruta ', '')}</span></div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 30],
  })
}

function cIcon(estado, colorRuta) {
  const fill = { pendiente: '#b8c3d8', sin_pedido: '#e0a100', con_pedido: '#41b61a' }[estado]
  return L.divIcon({
    className: '',
    html: `<div style="width:12px;height:12px;border-radius:50%;background:${fill};
      border:2px solid ${colorRuta};box-shadow:0 1px 3px rgba(0,0,0,.35)"></div>`,
    iconSize: [12, 12],
    iconAnchor: [6, 6],
  })
}

// Hace zoom al vendedor seleccionado
function MapFocus({ target }) {
  const map = useMap()
  useEffect(() => {
    if (target) map.flyTo([target.ping_lat, target.ping_lng], 14, { duration: 0.7 })
  }, [target])
  return null
}

export default function Tracking() {
  const [data, setData] = useState([])
  const [clientes, setClientes] = useState({}) // vid -> clientes[]
  const [geometrias, setGeometrias] = useState({}) // vid -> [[lat,lng],...]
  const [sel, setSel] = useState(null) // vendedor id seleccionado

  const cargar = () => api.vendedores().then(setData)
  useEffect(() => {
    cargar()
    const t = setInterval(cargar, 15000)
    return () => clearInterval(t)
  }, [])

  // Carga los clientes de cada ruta y calcula la polilínea de calle
  useEffect(() => {
    if (!data.length) return
    data.forEach(async (v) => {
      const cli = await api.clientesDeRuta(v.id)
      setClientes((m) => ({ ...m, [v.id]: cli }))
      const geo = await geometriaCalle(cli)
      setGeometrias((m) => ({ ...m, [v.id]: geo }))
    })
  }, [data.length && data.map((v) => v.id).join()])

  // Las tarjetas se ordenan por mayor tiempo sin preventa (el problema arriba)
  const ordenadas = useMemo(
    () => [...data].sort((a, b) => b.horas_sin_preventa - a.horas_sin_preventa),
    [data],
  )
  const alertas = data.filter((v) => v.horas_sin_preventa >= 4)
  const seleccionado = data.find((v) => v.id === sel)
  const pendientesSel = (clientes[sel] || []).filter((c) => c.estado === 'pendiente')

  const exportar = () =>
    exportExcel(
      data.map((v) => ({
        Ruta: v.ruta, Vendedor: v.nombre, 'Clientes atendidos': v.atendidos,
        Pendientes: v.pendientes, 'Vendido C$': v.monto,
        'Meta C$': v.meta_dia, 'Avance %': v.avance_meta,
        'Última preventa': v.ultima_preventa,
        'Horas sin preventa': v.horas_sin_preventa,
      })),
      'tracking-rutas', 'Tracking',
    )

  return (
    <div>
      {alertas.map((v) => (
        <div className="alert warn" key={v.id}>
          ⚠️ <b>{v.ruta} ({v.nombre}):</b>&nbsp;última preventa {haceTxt(v.horas_sin_preventa)} ·{' '}
          {v.pendientes} clientes pendientes en ruta
        </div>
      ))}

      <div className="split">
        <div className="panel" style={{ margin: 0 }}>
          <h2>Rutas y última posición</h2>
          <div className="sub">
            Managua · las líneas muestran el recorrido por calle de cada ruta
          </div>
          <div style={{ height: 460, borderRadius: 12, overflow: 'hidden' }}>
            <MapContainer center={[12.12, -86.26]} zoom={12} style={{ height: '100%' }}>
              <TileLayer
                attribution="&copy; OpenStreetMap"
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <MapFocus target={seleccionado} />
              {data.map((v, i) => (
                <Polyline
                  key={`pl-${v.id}`}
                  positions={geometrias[v.id] || []}
                  pathOptions={{
                    color: COLORES[i % COLORES.length],
                    weight: sel === v.id ? 5 : 3,
                    opacity: sel === null || sel === v.id ? 0.85 : 0.25,
                  }}
                />
              ))}
              {data.map((v, i) =>
                (clientes[v.id] || []).map((c) => (
                  <Marker key={`c-${c.id}`} position={[c.lat, c.lng]}
                    icon={cIcon(c.estado, COLORES[i % COLORES.length])}>
                    <Popup>
                      <b>{c.nombre}</b> · {c.barrio}<br />
                      {v.ruta} · {{ pendiente: 'pendiente de visita', sin_pedido: 'visitado sin pedido',
                        con_pedido: 'con preventa' }[c.estado]}
                      {c.visitado_at ? ` · ${c.visitado_at}` : ''}
                    </Popup>
                  </Marker>
                )),
              )}
              {data.map((v) => (
                <Marker key={v.id} position={[v.ping_lat, v.ping_lng]} icon={vIcon(v)}
                  eventHandlers={{ click: () => setSel(v.id === sel ? null : v.id) }}>
                  <Popup>
                    <b>{v.ruta}</b> · {v.nombre}<br />
                    Última preventa: {v.ultima_preventa} ({haceTxt(v.horas_sin_preventa)})<br />
                    {v.pendientes} clientes pendientes
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          </div>

          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 8, fontSize: 11.5, color: 'var(--ink-soft)' }}>
            <span><span style={{ color: '#41b61a' }}>●</span> preventa &lt;1 h</span>
            <span><span style={{ color: '#e0a100' }}>●</span> 1–3 h</span>
            <span><span style={{ color: '#d64545' }}>●</span> +3 h</span>
            <span><span style={{ color: '#41b61a' }}>◦</span> cliente con preventa</span>
            <span><span style={{ color: '#e0a100' }}>◦</span> sin pedido</span>
            <span><span style={{ color: '#b8c3d8' }}>◦</span> pendiente</span>
          </div>

          {seleccionado && (
            <div style={{ marginTop: 10, padding: '10px 12px', border: '1px solid var(--line)', borderRadius: 10 }}>
              <b style={{ fontSize: 13 }}>{seleccionado.ruta} · {seleccionado.nombre}</b>
              <span style={{ fontSize: 12, color: 'var(--ink-soft)' }}>
                {' '}— {pendientesSel.length} clientes pendientes por visitar
              </span>
              <table className="tab" style={{ marginTop: 6 }}>
                <tbody>
                  {pendientesSel.map((c) => (
                    <tr key={c.id}>
                      <td>{c.nombre}</td>
                      <td style={{ color: 'var(--ink-soft)' }}>{c.barrio}</td>
                      <td><span className="badge pendiente">pendiente</span></td>
                    </tr>
                  ))}
                  {pendientesSel.length === 0 && (
                    <tr><td style={{ color: 'var(--ink-soft)' }}>Ruta completada ✅</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div>
          <div className="btnrow" style={{ marginTop: 0, marginBottom: 10, justifyContent: 'flex-end' }}>
            <button className="btn ghost sm" onClick={exportar}>Exportar a Excel (.xlsx)</button>
          </div>
          <div className="rutagrid" style={{ gridTemplateColumns: '1fr' }}>
            {ordenadas.map((v) => (
              <div
                className={`rutacard ${v.horas_sin_preventa >= 4 ? 'alerted' : ''}`}
                key={v.id}
                style={{ cursor: 'pointer', borderColor: sel === v.id ? 'var(--navy)' : undefined }}
                onClick={() => setSel(v.id === sel ? null : v.id)}
              >
                <div className="rh">
                  <span className="ruta">
                    <span style={{ color: semaforo(v.horas_sin_preventa), marginRight: 5 }}>●</span>
                    {v.ruta}
                  </span>
                  <span className="vend">{v.nombre} · {v.dia}</span>
                </div>
                <div className="stats">
                  <div><b>{v.atendidos}</b>atendidos</div>
                  <div><b>{v.pendientes}</b>pendientes</div>
                  <div><b>{cs(v.monto)}</b>vendido</div>
                  <div><b>{v.ultima_preventa}</b>últ. preventa</div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
                  <div className="progress" style={{ flex: 1, marginRight: 10 }}>
                    <span style={{ width: `${Math.min(v.avance_meta, 100)}%` }} />
                  </div>
                  <span className="badge" style={{
                    background: `${semaforo(v.horas_sin_preventa)}18`,
                    color: semaforo(v.horas_sin_preventa), fontWeight: 600,
                  }}>
                    {haceTxt(v.horas_sin_preventa)}
                  </span>
                </div>
                <div style={{ fontSize: 11.5, color: 'var(--ink-soft)', marginTop: 5 }}>
                  {pct(v.avance_meta)} de la meta del día ({cs(v.meta_dia)})
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
