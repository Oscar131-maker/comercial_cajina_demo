const BASE = ''

async function req(path, options) {
  const r = await fetch(BASE + path, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  })
  if (!r.ok) {
    const t = await r.text()
    throw new Error(`${r.status} ${path}: ${t}`)
  }
  return r.json()
}

export const api = {
  login: (usuario, clave) =>
    req('/api/login', { method: 'POST', body: JSON.stringify({ usuario, clave }) }),
  meta: () => req('/api/meta'),
  vendedores: () => req('/api/vendedores'),
  clientesDeRuta: (vid) => req(`/api/vendedores/${vid}/clientes`),
  dashboard: (vid, desde, hasta) => {
    const p = new URLSearchParams()
    if (desde) p.set('desde', desde)
    if (hasta) p.set('hasta', hasta)
    const qs = p.toString()
    return req(`/api/vendedores/${vid}/dashboard${qs ? '?' + qs : ''}`)
  },
  buscarClientes: (q) => req(`/api/clientes?q=${encodeURIComponent(q)}`),
  crearCliente: (body) =>
    req('/api/clientes', { method: 'POST', body: JSON.stringify(body) }),
  actualizarCliente: (id, body) =>
    req(`/api/clientes/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  eliminarCliente: (id) => req(`/api/clientes/${id}`, { method: 'DELETE' }),
  productos: (q) => req(`/api/productos?q=${encodeURIComponent(q || '')}`),
  crearPedido: (cliente_id, items) =>
    req('/api/pedidos', {
      method: 'POST',
      body: JSON.stringify({ cliente_id, items }),
    }),
  marcarVisita: (cid, con_pedido) =>
    req(`/api/clientes/${cid}/visita`, {
      method: 'POST',
      body: JSON.stringify({ con_pedido }),
    }),
  camiones: () => req('/api/camiones'),
  prealisto: (rutas, camion_id) =>
    req('/api/prealisto', {
      method: 'POST',
      body: JSON.stringify({ rutas, camion_id }),
    }),
  entregas: () => req('/api/entregas'),
  registrarEntrega: (id, tipo, devolucion = 0) =>
    req(`/api/entregas/${id}`, {
      method: 'POST',
      body: JSON.stringify({ tipo, devolucion }),
    }),
  resumenEntregas: () => req('/api/entregas/resumen'),
  gerencia: () => req('/api/gerencia'),
}
