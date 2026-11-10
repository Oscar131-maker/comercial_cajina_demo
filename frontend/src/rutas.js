// Geometría de calle para el recorrido de una ruta.
// Intenta OSRM (calles reales); si falla (sin internet) usa
// líneas rectas entre los clientes en orden de ruta.
export async function geometriaCalle(clientes) {
  const puntos = clientes
    .slice()
    .sort((a, b) => (a.visitado_at || 'zz').localeCompare(b.visitado_at || 'zz') || a.id - b.id)
  const rectas = puntos.map((c) => [c.lat, c.lng])
  if (puntos.length < 2) return rectas
  try {
    const coords = puntos.map((c) => `${c.lng},${c.lat}`).join(';')
    const r = await fetch(
      `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson`,
    )
    if (!r.ok) return rectas
    const j = await r.json()
    const geo = j.routes?.[0]?.geometry?.coordinates
    return geo ? geo.map(([lng, lat]) => [lat, lng]) : rectas
  } catch {
    return rectas
  }
}
