import { useEffect, useRef, useState } from 'react'
import { api } from '../api.js'
import { cs } from '../format.js'
import { exportExcel } from '../excel.js'

export default function Facturador() {
  const [vendedores, setVendedores] = useState([])
  const [rutas, setRutas] = useState(['Ruta 1', 'Ruta 2', 'Ruta 3'])
  const [camiones, setCamiones] = useState([])
  const [camionId, setCamionId] = useState(null)
  const [pre, setPre] = useState(null)
  const [imprimir, setImprimir] = useState(false)
  const printRef = useRef(null)

  useEffect(() => {
    api.vendedores().then(setVendedores)
    api.camiones().then((cs2) => {
      setCamiones(cs2)
      setCamionId(cs2[0]?.id)
    })
  }, [])

  const toggle = (r) =>
    setRutas((prev) => (prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]))

  const generar = async () => setPre(await api.prealisto(rutas, camionId))

  const exportar = () => {
    if (!pre) return
    exportExcel(
      pre.lineas.map((l) => ({
        Producto: l.producto, 'Unid. por caja': l.unidades_por_caja,
        'Total unidades': l.unidades, Cajas: l.cajas,
        'Unidades sueltas': l.unidades_sueltas,
      })),
      `prealisto-${pre.camion.nombre.split(' ')[1]}`, 'Prealisto',
    )
  }

  const exportarFacturas = () => {
    if (!pre) return
    exportExcel(
      pre.facturas.map((f) => ({
        Factura: f.numero, Cliente: f.cliente, Barrio: f.barrio,
        Ruta: f.ruta, Vendedor: f.vendedor, 'Total C$': f.total,
      })),
      'facturas-en-serie', 'Facturas',
    )
  }

  return (
    <div>
      <div className="split">
        <div className="panel" style={{ marginTop: 0 }}>
          <h2>1 · Elegir rutas y camión</h2>
          <div className="sub">Las preventas de estas rutas se consolidan en un solo listado</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
            {vendedores.map((v) => (
              <label key={v.ruta} className={`badge ${rutas.includes(v.ruta) ? 'con_pedido' : 'pend'}`}
                style={{ cursor: 'pointer', padding: '7px 14px', fontSize: 13, border: rutas.includes(v.ruta) ? '2px solid var(--green-deep)' : '2px solid transparent' }}>
                <input type="checkbox" checked={rutas.includes(v.ruta)}
                  onChange={() => toggle(v.ruta)} style={{ display: 'none' }} />
                {v.ruta}
              </label>
            ))}
          </div>
          <select className="input" value={camionId || ''} onChange={(e) => setCamionId(Number(e.target.value))}>
            {camiones.map((c) => (
              <option key={c.id} value={c.id}>{c.nombre} — {c.placa}</option>
            ))}
          </select>
          <div className="btnrow">
            <button className="btn" onClick={generar} disabled={!rutas.length || !camionId}>
              Generar prealisto
            </button>
          </div>
        </div>

        <div className="panel" style={{ marginTop: 0 }}>
          <h2>2 · Facturas en serie</h2>
          <div className="sub">Un solo clic imprime todas las facturas de las rutas elegidas</div>
          <div className="btnrow" style={{ marginTop: 0 }}>
            <button className="btn green" disabled={!pre || !pre.facturas.length}
              onClick={() => { setImprimir(true); setTimeout(() => window.print(), 100) }}>
              Imprimir facturas {pre ? `(${pre.facturas.length})` : ''}
            </button>
            <button className="btn ghost" disabled={!pre} onClick={exportar}>
              Exportar prealisto a Excel (.xlsx)
            </button>
            <button className="btn ghost" disabled={!pre} onClick={exportarFacturas}>
              Exportar facturas a Excel (.xlsx)
            </button>
          </div>
          {pre && (
            <div className="alert info" style={{ marginBottom: 0 }}>
              🚚 <b>{pre.camion.nombre}</b> ({pre.camion.placa}) sale con{' '}
              <b>{pre.total_facturas} facturas</b> por <b>{cs(pre.monto_total)}</b>
              {' '}· rutas {pre.rutas.join(', ')}
            </div>
          )}
        </div>
      </div>

      {pre && (
        <div className="panel">
          <h2>Prealisto consolidado</h2>
          <div className="sub">Cajas más unidades — lo que se carga físicamente al camión</div>
          <table className="tab">
            <thead>
              <tr>
                <th>Producto</th>
                <th className="num">Unid./caja</th>
                <th className="num">Unidades</th>
                <th className="num">Cajas</th>
                <th className="num">Unid. sueltas</th>
              </tr>
            </thead>
            <tbody>
              {pre.lineas.map((l, i) => (
                <tr key={i}>
                  <td>{l.producto}</td>
                  <td className="num">{l.unidades_por_caja}</td>
                  <td className="num">{l.unidades}</td>
                  <td className="num"><b>{l.cajas}</b></td>
                  <td className="num"><b>{l.unidades_sueltas}</b></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {imprimir && pre && (
        <div className="print-area" ref={printRef} style={{ display: 'block' }}>
          <div className="alert info" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>Vista previa de impresión — {pre.facturas.length} facturas</span>
            <button className="btn sm ghost" onClick={() => setImprimir(false)}>Cerrar vista previa</button>
          </div>
          {pre.facturas.map((f) => (
            <div className="factura-doc" key={f.numero}>
              <div className="fhead">
                <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                  <img src="/logotipo.png" alt="" />
                  <div>
                    <h4>COMERCIAL CAJINA</h4>
                    <div style={{ fontSize: 11, color: 'var(--ink-soft)' }}>
                      Distribuidora de consumo masivo · Managua, Nicaragua · RUC 0011506920001J
                    </div>
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontWeight: 700, fontSize: 17, color: 'var(--navy)' }}>FACTURA {f.numero}</div>
                  <div style={{ fontSize: 11.5 }}>Fecha: {f.fecha}</div>
                </div>
              </div>
              <div style={{ marginTop: 12, fontSize: 12.5 }}>
                <b>Cliente:</b> {f.cliente} · {f.barrio} &nbsp;|&nbsp; <b>Ruta:</b> {f.ruta} · <b>Vendedor:</b> {f.vendedor}
              </div>
              <table>
                <thead>
                  <tr><th>Producto</th><th className="num">Cant.</th><th className="num">P. unit.</th><th className="num">Importe</th></tr>
                </thead>
                <tbody>
                  {f.items.map((i, k) => (
                    <tr key={k}>
                      <td>{i.producto}</td>
                      <td className="num">{i.cantidad}</td>
                      <td className="num">{cs(i.precio_unit)}</td>
                      <td className="num">{cs(i.importe)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="ftot">TOTAL&nbsp;&nbsp;{cs(f.total)}</div>
              <div style={{ marginTop: 18, fontSize: 11, color: 'var(--ink-soft)', display: 'flex', justifyContent: 'space-between' }}>
                <span>Recibido conforme: ______________________</span>
                <span>Entrega: {pre.camion.nombre}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
