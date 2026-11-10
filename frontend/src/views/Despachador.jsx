import { useEffect, useState } from 'react'
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet'
import L from 'leaflet'
import { api } from '../api.js'
import { cs } from '../format.js'
import { exportExcel } from '../excel.js'
import PhoneFrame from '../components/PhoneFrame.jsx'

const COLORS = { pendiente: '#e8a317', total: '#41b61a', parcial: '#d64545' }

function icon(color) {
  return L.divIcon({
    className: '',
    html: `<div style="width:18px;height:18px;border-radius:50%;background:${color};
      border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35)"></div>`,
    iconSize: [18, 18], iconAnchor: [9, 9],
  })
}

export default function Despachador() {
  const [facturas, setFacturas] = useState([])
  const [resumen, setResumen] = useState(null)
  const [devol, setDevol] = useState({}) // factura_id -> devolución

  const cargar = () => {
    api.entregas().then(setFacturas)
    api.resumenEntregas().then(setResumen)
  }
  useEffect(() => {
    cargar()
    const t = setInterval(cargar, 10000) // "en vivo"
    return () => clearInterval(t)
  }, [])

  const marcar = async (f, tipo) => {
    await api.registrarEntrega(f.id, tipo, tipo === 'parcial' ? Number(devol[f.id] || 0) : 0)
    cargar()
  }

  const pendientes = facturas.filter((f) => f.estado_entrega === 'pendiente')

  const exportar = () =>
    exportExcel(
      facturas.map((f) => ({
        Factura: f.numero, Cliente: f.cliente, Barrio: f.barrio, Ruta: f.ruta,
        'Total C$': f.total, Entrega: f.estado_entrega, 'Devolución C$': f.devolucion,
      })),
      'preliquidacion', 'Preliquidación',
    )

  return (
    <div className="phonewrap">
      <PhoneFrame title="Facturas por entregar" subtitle="Despachador · Camión en ruta">
        <div style={{ flex: 1, overflowY: 'auto', padding: 12 }}>
          <div className="factlist">
            {pendientes.length === 0 && (
              <div className="alert ok">Todas las facturas fueron procesadas.</div>
            )}
            {pendientes.map((f) => (
              <div className="factitem" key={f.id} style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <div className="fi">
                    <b>{f.numero}</b> · {f.cliente}
                    <div className="sub">{f.barrio} — {cs(f.total)}</div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                  <button className="btn green sm" style={{ flex: 1 }} onClick={() => marcar(f, 'total')}>
                    Entrega total
                  </button>
                  <input
                    type="number" placeholder="Devol. C$"
                    style={{ width: 90, padding: '6px 8px', fontSize: 12 }}
                    value={devol[f.id] || ''}
                    onChange={(e) => setDevol((p) => ({ ...p, [f.id]: e.target.value }))}
                  />
                  <button className="btn warn sm" onClick={() => marcar(f, 'parcial')}>Parcial</button>
                </div>
              </div>
            ))}
          </div>

          {facturas.some((f) => f.estado_entrega !== 'pendiente') && (
            <div style={{ marginTop: 14, fontSize: 12 }}>
              <b>Procesadas</b>
              {facturas.filter((f) => f.estado_entrega !== 'pendiente').map((f) => (
                <div key={f.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0', borderBottom: '1px solid #edf1f7' }}>
                  <span>{f.numero} · {f.cliente}</span>
                  <span className={`badge ${f.estado_entrega}`}>{f.estado_entrega}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </PhoneFrame>

      <div className="side">
        {resumen && (
          <div className="cards" style={{ marginTop: 0 }}>
            <div className="card"><div className="k">Facturas</div><div className="v navy">{resumen.facturas}</div>
              <div className="foot">{resumen.totales} totales · {resumen.parciales} parciales · {resumen.pendientes} pendientes</div></div>
            <div className="card"><div className="k">Monto despachado</div><div className="v">{cs(resumen.monto)}</div></div>
            <div className="card"><div className="k">Devolución</div><div className="v red">{cs(resumen.devolucion)}</div></div>
            <div className="card"><div className="k">Efectivo esperado</div><div className="v green">{cs(resumen.efectivo_esperado)}</div>
              <div className="foot">El transportista llega preliquidado</div></div>
          </div>
        )}

        <div className="btnrow" style={{ justifyContent: 'flex-end' }}>
          <button className="btn ghost sm" onClick={exportar}>Exportar a Excel (.xlsx)</button>
        </div>

        <div className="panel">
          <h2>Mapa de entrega — oficina</h2>
          <div className="sub">Se actualiza conforme el despachador marca entregas</div>
          <div style={{ height: 320, borderRadius: 12, overflow: 'hidden' }}>
            <MapContainer center={[12.12, -86.26]} zoom={12} style={{ height: '100%' }}>
              <TileLayer attribution="&copy; OpenStreetMap" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
              {(resumen?.entregadas_geo || []).map((g, i) => (
                <Marker key={i} position={[g.lat, g.lng]} icon={icon(COLORS[g.estado])}>
                  <Popup>{g.estado}</Popup>
                </Marker>
              ))}
            </MapContainer>
          </div>
          <div className="legend">
            <span><i className="dot pendiente" /> Pendiente</span>
            <span><i className="dot con_pedido" /> Entrega total</span>
            <span><i className="dot sin_pedido" /> Entrega parcial</span>
          </div>
        </div>
      </div>
    </div>
  )
}
