import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { cs, pct } from '../format.js'
import { exportExcel } from '../excel.js'

export default function DashboardVendedor() {
  const [vendedores, setVendedores] = useState([])
  const [vid, setVid] = useState(null)
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [d, setD] = useState(null)

  useEffect(() => {
    api.vendedores().then((vs) => {
      setVendedores(vs)
      setVid(vs.find((v) => v.dia === 'Viernes')?.id || vs[0].id)
    })
  }, [])

  useEffect(() => {
    if (vid) api.dashboard(vid, desde || null, hasta || null).then(setD)
  }, [vid, desde, hasta])

  const exportar = () => {
    if (!d) return
    exportExcel([{
      Vendedor: d.vendedor, Ruta: d.ruta, 'Clientes visitados': d.visitados,
      'Cartera total': d.cartera_total, Pedidos: d.pedidos,
      'Efectividad %': d.efectividad, 'Vendido C$': d.vendido,
      'Meta C$': d.meta, 'Avance meta %': d.avance_meta,
    }], `dashboard-${d.ruta.replace(' ', '-')}`, 'Dashboard')
  }

  return (
    <div>
      <div className="panel" style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'flex-end', marginTop: 0 }}>
        <div style={{ minWidth: 240, flex: 1 }}>
          <div className="k" style={{ fontSize: 12, color: 'var(--ink-soft)', marginBottom: 4 }}>Vendedor</div>
          <select className="input" value={vid || ''} onChange={(e) => setVid(Number(e.target.value))}>
            {vendedores.map((v) => (
              <option key={v.id} value={v.id}>{v.ruta} · {v.nombre}</option>
            ))}
          </select>
        </div>
        <div>
          <div className="k" style={{ fontSize: 12, color: 'var(--ink-soft)', marginBottom: 4 }}>Desde</div>
          <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} />
        </div>
        <div>
          <div className="k" style={{ fontSize: 12, color: 'var(--ink-soft)', marginBottom: 4 }}>Hasta</div>
          <input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} />
        </div>
        <button className="btn ghost sm" onClick={exportar}>Exportar a Excel (.xlsx)</button>
      </div>

      {d && (
        <>
          <div className="cards">
            <div className="card">
              <div className="k">Clientes visitados</div>
              <div className="v navy">{d.visitados}<span style={{ fontSize: 15, color: 'var(--ink-soft)' }}> de {d.cartera_total}</span></div>
              <div className="foot">Cartera asignada</div>
            </div>
            <div className="card">
              <div className="k">Pedidos levantados</div>
              <div className="v">{d.pedidos}</div>
              <div className="foot">{desde || hasta ? 'En el rango elegido' : 'Hoy'}</div>
            </div>
            <div className="card">
              <div className="k">Efectividad</div>
              <div className="v amber">{pct(d.efectividad)}</div>
              <div className="foot">{d.visitados} visitados de {d.cartera_total} en cartera</div>
            </div>
            <div className="card">
              <div className="k">Avance de meta</div>
              <div className="v green">{pct(d.avance_meta)}</div>
              <div className="foot">{cs(d.vendido)} vendidos de {cs(d.meta)}</div>
            </div>
          </div>

          <div className="panel">
            <h2>Meta del día — {d.vendedor}</h2>
            <div className="sub">{cs(d.vendido)} de {cs(d.meta)} · {pct(d.avance_meta)}</div>
            <div className={`progress ${d.avance_meta >= 100 ? 'over' : ''}`} style={{ height: 18 }}>
              <span style={{ width: `${Math.min(d.avance_meta, 100)}%` }} />
            </div>
            {d.avance_meta >= 100 && (
              <div className="alert ok" style={{ marginBottom: 0 }}>
                ✅ Meta superada — {d.vendedor} lleva {pct(d.avance_meta)} de su objetivo del día.
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
