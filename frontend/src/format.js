export const cs = (n) =>
  'C$ ' +
  Number(n || 0).toLocaleString('es-NI', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })

export const pct = (n) => `${Number(n || 0).toFixed(2)}%`
