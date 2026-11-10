import { useEffect, useState } from 'react'
import { Bar } from 'react-chartjs-2'
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement, Tooltip, Legend,
} from 'chart.js'
import { api } from '../api.js'
import { cs, pct } from '../format.js'
import { exportExcel } from '../excel.js'

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend)

export default function Gerencia() {
  const [g, setG] = useState(null)

  useEffect(() => { api.gerencia().then(setG) }, [])

  if (!g) return <p>Cargando…</p>

  const chartData = {
    labels: g.ventas_por_ruta.map((r) => r.ruta),
    datasets: [
      {
        label: 'Vendido hoy (C$)',
        data: g.ventas_por_ruta.map((r) => r.vendido),
        backgroundColor: '#01337a',
        borderRadius: 6,
      },
      {
        label: 'Meta del día (C$)',
        data: g.ventas_por_ruta.map((r) => r.meta),
        backgroundColor: '#c9d8f2',
        borderRadius: 6,
      },
    ],
  }

  const exportar = () =>
    exportExcel(
      g.incentivos.map((i) => ({
        Vendedor: i.vendedor, Ruta: i.ruta, 'Vendido mes C$': i.vendido_mes,
        'Meta individual C$': i.meta_individual, 'Avance %': i.avance,
        'Sobre umbral 80%': i.sobre_umbral ? 'Sí' : 'No',
      })),
      'incentivos', 'Incentivos',
    )

  return (
    <div>
      <div className="cards" style={{ marginTop: 0 }}>
        <div className="card">
          <div className="k">Ventas del día</div>
          <div className="v navy">{cs(g.vendido_dia)}</div>
          <div className="foot">{pct(g.avance_dia_empresa)} de la meta diaria ({cs(g.meta_dia_empresa)})</div>
        </div>
        <div className="card">
          <div className="k">Ventas del mes</div>
          <div className="v">{cs(g.vendido_mes)}</div>
          <div className="foot">{pct(g.avance_mes)} de la meta mensual ({cs(g.meta_empresa_mes)})</div>
        </div>
        <div className="card">
          <div className="k">Margen del día</div>
          <div className="v green">{pct(g.margen_pct)}</div>
          <div className="foot">Precio de venta contra costo</div>
        </div>
        <div className="card">
          <div className="k">Umbral de incentivo</div>
          <div className="v amber">{cs(g.umbral_incentivo)}</div>
          <div className="foot">80% de la meta mensual — {g.sobre_umbral_empresa ? 'empresa sobre el umbral' : 'empresa bajo el umbral'}</div>
        </div>
      </div>

      <div className="split">
        <div className="panel" style={{ marginTop: 0 }}>
          <h2>Ventas de hoy por ruta</h2>
          <div className="sub">Vendido contra meta diaria de cada vendedor</div>
          <div className="chartbox">
            <Bar
              data={chartData}
              options={{
                responsive: true, maintainAspectRatio: false,
                scales: { y: { ticks: { callback: (v) => `C$ ${v / 1000}k` } } },
                plugins: { legend: { position: 'bottom' } },
              }}
            />
          </div>
        </div>

        <div className="panel" style={{ marginTop: 0 }}>
          <h2>Incentivos — regla del 80%</h2>
          <div className="sub">
            Quien supere {cs(g.umbral_incentivo / g.incentivos.length || 1)} individual
            (80% de su meta) gana incentivo del mes
          </div>
          <table className="tab">
            <thead>
              <tr>
                <th>Vendedor</th>
                <th className="num">Vendido mes</th>
                <th className="num">Avance</th>
                <th>Incentivo</th>
              </tr>
            </thead>
            <tbody>
              {g.incentivos.map((i) => (
                <tr key={i.ruta}>
                  <td>{i.vendedor}<div style={{ fontSize: 11, color: 'var(--ink-soft)' }}>{i.ruta}</div></td>
                  <td className="num">{cs(i.vendido_mes)}</td>
                  <td className="num">{pct(i.avance)}</td>
                  <td>{i.sobre_umbral
                    ? <span className="badge con_pedido">Sobre el umbral</span>
                    : <span className="badge pend">Bajo el umbral</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="btnrow">
            <button className="btn ghost sm" onClick={exportar}>Exportar a Excel (.xlsx)</button>
          </div>
        </div>
      </div>
    </div>
  )
}
