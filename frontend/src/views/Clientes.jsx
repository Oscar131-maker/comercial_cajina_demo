import { useEffect, useState } from 'react'
import { api } from '../api.js'
import { exportExcel } from '../excel.js'

const ESTADOS = {
  pendiente: 'Pendiente',
  sin_pedido: 'Sin pedido',
  con_pedido: 'Con preventa',
}

const FORM_VACIO = { nombre: '', barrio: '', vendedor_id: '', lat: '', lng: '' }

export default function Clientes() {
  const [q, setQ] = useState('')
  const [res, setRes] = useState([])
  const [vendedores, setVendedores] = useState([])
  const [editando, setEditando] = useState(null) // null | 'nuevo' | cliente
  const [form, setForm] = useState(FORM_VACIO)
  const [alerta, setAlerta] = useState(null) // {tipo, texto, duplicados}
  const [busy, setBusy] = useState(false)

  const cargar = () => api.buscarClientes(q).then(setRes)
  useEffect(() => {
    api.vendedores().then(setVendedores)
  }, [])
  useEffect(() => {
    const t = setTimeout(cargar, 200)
    return () => clearTimeout(t)
  }, [q])

  const abrirNuevo = () => {
    setEditando('nuevo')
    setForm({ ...FORM_VACIO, vendedor_id: vendedores[0]?.id || '' })
    setAlerta(null)
  }

  const abrirEditar = (c) => {
    setEditando(c)
    setForm({
      nombre: c.nombre, barrio: c.barrio, vendedor_id: c.vendedor_id,
      lat: c.lat, lng: c.lng,
    })
    setAlerta(null)
  }

  const guardar = async (forzar = false) => {
    setBusy(true)
    setAlerta(null)
    const body = {
      nombre: form.nombre, barrio: form.barrio,
      vendedor_id: Number(form.vendedor_id),
      lat: form.lat === '' ? null : Number(form.lat),
      lng: form.lng === '' ? null : Number(form.lng),
      forzar,
    }
    try {
      if (editando === 'nuevo') {
        await api.crearCliente(body)
      } else {
        await api.actualizarCliente(editando.id, body)
      }
      setEditando(null)
      cargar()
    } catch (e) {
      // 409 → detalle con duplicados viene en el body
      try {
        const det = JSON.parse(e.message.split(': ').slice(1).join(': ')).detail
        setAlerta({ tipo: 'dup', texto: det.mensaje, duplicados: det.duplicados })
      } catch {
        setAlerta({ tipo: 'err', texto: e.message })
      }
    } finally {
      setBusy(false)
    }
  }

  const eliminar = async (c) => {
    if (!window.confirm(`¿Eliminar "${c.nombre}"?`)) return
    setAlerta(null)
    try {
      await api.eliminarCliente(c.id)
      cargar()
    } catch (e) {
      setAlerta({ tipo: 'err', texto: e.message })
    }
  }

  const exportar = () =>
    exportExcel(
      res.map((c) => ({
        Cliente: c.nombre, Barrio: c.barrio, Ruta: c.ruta,
        Estado: ESTADOS[c.estado] || c.estado,
        'Visitado a las': c.visitado_at || '—',
        Lat: c.lat, Lng: c.lng,
      })),
      'clientes', 'Clientes',
    )

  return (
    <div className="split" style={{ alignItems: 'start' }}>
      <div className="panel" style={{ marginTop: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div>
            <h2>Clientes</h2>
            <div className="sub" style={{ marginBottom: 0 }}>
              {res.length} pulperías en cartera — busque antes de crear para evitar duplicados
            </div>
          </div>
          <div className="btnrow" style={{ marginTop: 0 }}>
            <button className="btn ghost sm" onClick={exportar}>Exportar a Excel (.xlsx)</button>
            <button className="btn sm" onClick={abrirNuevo}>+ Nuevo cliente</button>
          </div>
        </div>

        <input
          type="text" style={{ margin: '14px 0 6px' }}
          placeholder='Buscar por nombre, p. ej. "Doña Marta"'
          value={q} onChange={(e) => setQ(e.target.value)}
        />

        {alerta?.tipo === 'err' && <div className="alert warn">⚠️ {alerta.texto}</div>}

        <table className="tab">
          <thead>
            <tr><th>Cliente</th><th>Barrio</th><th>Ruta</th><th>Estado</th><th></th></tr>
          </thead>
          <tbody>
            {res.map((c) => (
              <tr key={c.id}>
                <td>{c.nombre}</td>
                <td>{c.barrio}</td>
                <td><span className="badge con_pedido">{c.ruta}</span></td>
                <td><span className={`badge ${c.estado}`}>{ESTADOS[c.estado]}</span></td>
                <td className="num" style={{ whiteSpace: 'nowrap' }}>
                  <button className="btn ghost sm" onClick={() => abrirEditar(c)}>Editar</button>{' '}
                  <button className="btn ghost sm" style={{ color: 'var(--red)' }}
                    onClick={() => eliminar(c)}>Eliminar</button>
                </td>
              </tr>
            ))}
            {res.length === 0 && (
              <tr><td colSpan={5} style={{ color: 'var(--ink-soft)' }}>
                Sin resultados — use "+ Nuevo cliente" para darlo de alta.
              </td></tr>
            )}
          </tbody>
        </table>
      </div>

      {editando && (
        <div className="panel" style={{ marginTop: 0 }}>
          <h2>{editando === 'nuevo' ? 'Nuevo cliente' : `Editar · ${editando.nombre}`}</h2>
          <div className="sub">
            Si el nombre ya existe en otra ruta, el sistema lo avisa antes de guardar.
          </div>

          {alerta?.tipo === 'dup' && (
            <div className="alert warn" style={{ display: 'block' }}>
              ⚠️ <b>{alerta.texto}</b>
              <ul style={{ margin: '8px 0 4px', paddingLeft: 18, fontSize: 12.5 }}>
                {alerta.duplicados.map((d) => (
                  <li key={d.id}>{d.nombre} — {d.barrio} ({d.ruta})</li>
                ))}
              </ul>
              <button className="btn warn sm" disabled={busy} onClick={() => guardar(true)}>
                Crear de todos modos
              </button>
            </div>
          )}

          <div style={{ display: 'grid', gap: 10 }}>
            <label style={{ fontSize: 13 }}>
              Nombre
              <input type="text" value={form.nombre}
                onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))}
                placeholder="Pulpería …" />
            </label>
            <label style={{ fontSize: 13 }}>
              Barrio
              <input type="text" value={form.barrio}
                onChange={(e) => setForm((f) => ({ ...f, barrio: e.target.value }))}
                placeholder="Barrio / colonia" />
            </label>
            <label style={{ fontSize: 13 }}>
              Ruta asignada
              <select className="input" value={form.vendedor_id}
                onChange={(e) => setForm((f) => ({ ...f, vendedor_id: e.target.value }))}>
                {vendedores.map((v) => (
                  <option key={v.id} value={v.id}>{v.ruta} · {v.nombre} ({v.dia})</option>
                ))}
              </select>
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <label style={{ fontSize: 13 }}>
                Latitud <span style={{ color: 'var(--ink-soft)' }}>(opcional)</span>
                <input type="number" step="any" value={form.lat}
                  onChange={(e) => setForm((f) => ({ ...f, lat: e.target.value }))} />
              </label>
              <label style={{ fontSize: 13 }}>
                Longitud <span style={{ color: 'var(--ink-soft)' }}>(opcional)</span>
                <input type="number" step="any" value={form.lng}
                  onChange={(e) => setForm((f) => ({ ...f, lng: e.target.value }))} />
              </label>
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--ink-soft)' }}>
              Sin coordenadas, el cliente queda cerca del centro de Managua para que
              igual aparezca en el mapa del prevendedor.
            </div>
          </div>

          <div className="btnrow">
            <button className="btn" disabled={busy || !form.nombre.trim()} onClick={() => guardar(false)}>
              {editando === 'nuevo' ? 'Crear cliente' : 'Guardar cambios'}
            </button>
            <button className="btn ghost" onClick={() => { setEditando(null); setAlerta(null) }}>
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
