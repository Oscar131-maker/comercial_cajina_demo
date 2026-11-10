import { useEffect, useMemo, useState } from 'react'
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet'
import L from 'leaflet'
import { api } from '../api.js'
import { cs } from '../format.js'
import { geometriaCalle } from '../rutas.js'
import PhoneFrame from '../components/PhoneFrame.jsx'

const COLORS = { pendiente: '#e8a317', sin_pedido: '#d64545', con_pedido: '#41b61a' }
const LABELS = {
  pendiente: 'Pendiente',
  sin_pedido: 'Atendido · sin pedido',
  con_pedido: 'Atendido · con preventa',
}

function icon(color) {
  return L.divIcon({
    className: '',
    html: `<div style="width:20px;height:20px;border-radius:50%;background:${color};
      border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35)"></div>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10],
  })
}

export default function Prevendedor() {
  const [vendedores, setVendedores] = useState([])
  const [vid, setVid] = useState(null)
  const [clientes, setClientes] = useState([])
  const [sel, setSel] = useState(null)
  const [q, setQ] = useState('')
  const [productos, setProductos] = useState([])
  const [items, setItems] = useState({}) // producto_id -> {prod, cantidad}
  const [ticket, setTicket] = useState(null)
  const [busy, setBusy] = useState(false)
  const [geo, setGeo] = useState([]) // polilínea de calle de la ruta

  useEffect(() => {
    api.vendedores().then((vs) => {
      setVendedores(vs)
      const viernes = vs.find((v) => v.dia === 'Viernes') || vs[0]
      setVid(viernes.id)
    })
  }, [])

  const cargarClientes = (id) =>
    api.clientesDeRuta(id).then(async (cli) => {
      setClientes(cli)
      setGeo(await geometriaCalle(cli))
    })
  useEffect(() => {
    if (vid) cargarClientes(vid)
  }, [vid])

  useEffect(() => {
    const t = setTimeout(() => {
      api.productos(q).then(setProductos)
    }, 200)
    return () => clearTimeout(t)
  }, [q])

  const center = useMemo(() => [12.1364, -86.2659], [])

  const setQty = (p, cantidad) => {
    setItems((prev) => {
      const next = { ...prev }
      if (cantidad <= 0) delete next[p.id]
      else next[p.id] = { prod: p, cantidad }
      return next
    })
  }

  const total = Object.values(items).reduce(
    (s, i) => s + i.cantidad * i.prod.precio, 0)

  const enviar = async () => {
    setBusy(true)
    try {
      const ped = await api.crearPedido(
        sel.id,
        Object.values(items).map((i) => ({
          producto_id: i.prod.id, cantidad: i.cantidad,
        })),
      )
      setTicket({ ...ped, barrio: sel.barrio, vendedor: vendedores.find(v => v.id === vid)?.nombre })
      setItems({})
      cargarClientes(vid)
    } finally {
      setBusy(false)
    }
  }

  const sinPedido = async () => {
    await api.marcarVisita(sel.id, false)
    setSel(null)
    cargarClientes(vid)
  }

  const clienteSel = clientes.find((c) => c.id === sel?.id) || sel

  return (
    <div className="phonewrap">
      <PhoneFrame
        title="Mis clientes de hoy"
        subtitle={`${vendedores.find(v => v.id === vid)?.ruta || ''} · ${vendedores.find(v => v.id === vid)?.dia || ''}`}
      >
        <div className="map">
          <MapContainer center={center} zoom={14} style={{ position: 'absolute', inset: 0 }}>
            <TileLayer
              attribution="&copy; OpenStreetMap"
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <Polyline
              positions={geo}
              pathOptions={{ color: '#01337a', weight: 4, opacity: 0.55, dashArray: '2 6' }}
            />
            {clientes.map((c) => (
              <Marker
                key={c.id}
                position={[c.lat, c.lng]}
                icon={icon(COLORS[c.estado])}
                eventHandlers={{ click: () => { setSel(c); setTicket(null) } }}
              >
                <Popup>{c.nombre}</Popup>
              </Marker>
            ))}
          </MapContainer>
        </div>

        {clienteSel && !ticket && (
          <div className="sheet">
            <button className="close" onClick={() => setSel(null)}>✕</button>
            <h3>{clienteSel.nombre}</h3>
            <div className="barrio">
              {clienteSel.barrio} · <span className={`badge ${clienteSel.estado}`}>{LABELS[clienteSel.estado]}</span>
            </div>

            <div style={{ margin: '12px 0 6px' }}>
              <input
                type="text"
                placeholder='Buscar producto: "sardina 155"'
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>

            <div style={{ maxHeight: 200, overflowY: 'auto' }}>
              {productos.map((p) => (
                <div className="qty-row" key={p.id}>
                  <div className="pname">
                    {p.nombre}
                    <div className="ppres">{p.presentacion} · {cs(p.precio)}</div>
                  </div>
                  <div className="qtyctl">
                    <button onClick={() => setQty(p, (items[p.id]?.cantidad || 0) - 1)}>−</button>
                    <input
                      type="number" min="0"
                      value={items[p.id]?.cantidad || 0}
                      onChange={(e) => setQty(p, Number(e.target.value))}
                    />
                    <button onClick={() => setQty(p, (items[p.id]?.cantidad || 0) + 1)}>+</button>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, marginTop: 10 }}>
              <span>Total proforma</span><span>{cs(total)}</span>
            </div>
            <div className="btnrow">
              <button className="btn green" style={{ flex: 1 }} disabled={!total || busy} onClick={enviar}>
                Guardar preventa
              </button>
              <button className="btn ghost" onClick={sinPedido}>Sin pedido</button>
            </div>
          </div>
        )}

        {ticket && (
          <div className="sheet">
            <button className="close" onClick={() => { setTicket(null); setSel(null) }}>✕</button>
            <div className="doc">
              <h4>COMERCIAL CAJINA</h4>
              <div className="dc">Proforma de preventa · {ticket.factura}</div>
              <div className="dc">RUC 0011506920001J · Managua</div>
              <hr style={{ border: 0, borderTop: '1px dashed #aab6c8' }} />
              <div><b>Cliente:</b> {ticket.cliente}</div>
              <div><b>Barrio:</b> {ticket.barrio}</div>
              <div><b>Ruta:</b> {ticket.ruta} · <b>Hora:</b> {ticket.hora}</div>
              <table>
                <tbody>
                  {ticket.items.map((i, k) => (
                    <tr key={k}>
                      <td>{i.cantidad} × {i.producto}</td>
                      <td className="num">{cs(i.importe)}</td>
                    </tr>
                  ))}
                  <tr className="tot">
                    <td>TOTAL</td>
                    <td className="num">{cs(ticket.total)}</td>
                  </tr>
                </tbody>
              </table>
              <div className="entrega">Fecha de entrega: {ticket.fecha_entrega}</div>
            </div>
            <div className="btnrow">
              <button className="btn" style={{ flex: 1 }} onClick={() => window.print()}>
                Imprimir ticket
              </button>
              <button className="btn ghost" onClick={() => { setTicket(null); setSel(null) }}>Cerrar</button>
            </div>
          </div>
        )}
      </PhoneFrame>

      <div className="side">
        <div className="panel">
          <h2>Ruta del día</h2>
          <div className="sub">Solo los clientes que le tocan hoy al prevendedor</div>
          <select
            className="input"
            value={vid || ''}
            onChange={(e) => { setVid(Number(e.target.value)); setSel(null); setTicket(null) }}
          >
            {vendedores.map((v) => (
              <option key={v.id} value={v.id}>
                {v.ruta} · {v.nombre} ({v.dia})
              </option>
            ))}
          </select>
          <div className="legend" style={{ marginTop: 14 }}>
            <span><i className="dot pendiente" /> Pendiente</span>
            <span><i className="dot sin_pedido" /> Atendido · sin pedido</span>
            <span><i className="dot con_pedido" /> Atendido · con preventa</span>
          </div>
        </div>
        <div className="panel">
          <h2>Clientes ({clientes.length})</h2>
          <table className="tab">
            <tbody>
              {clientes.map((c) => (
                <tr key={c.id} style={{ cursor: 'pointer' }} onClick={() => { setSel(c); setTicket(null) }}>
                  <td>{c.nombre}<div style={{ fontSize: 11, color: 'var(--ink-soft)' }}>{c.barrio}</div></td>
                  <td><span className={`badge ${c.estado}`}>{LABELS[c.estado]}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
