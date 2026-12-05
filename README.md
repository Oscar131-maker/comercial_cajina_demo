# Comercial Cajina — Demo operativo

Sistema de ventas, rutas y despacho para distribución de consumo masivo en
Managua. Demo con datos de muestra: rutas, pulperías, productos (sardinas,
jugos, galletas), montos en córdobas (C$).

## Capturas

![Vista 1](docs/shot-1.png)
![Vista 2](docs/shot-2.png)
![Vista 3](docs/shot-3.png)
![Vista 4](docs/shot-4.png)
![Vista 5](docs/shot-5.png)

## Stack

- **Frontend**: React + Vite, Leaflet (OpenStreetMap), SheetJS (Excel .xlsx), Chart.js, Poppins.
- **Backend**: FastAPI + SQLAlchemy.
- **Base de datos**: PostgreSQL vía `DATABASE_URL` (Railway plugin). Sin la
  variable usa SQLite local — sirve para desarrollo sin instalar nada más.

## Correr en local

```powershell
# Backend (puerto 8000) — desde la carpeta backend
pip install -r requirements.txt
python -m uvicorn app.main:app --reload

# Frontend (puerto 5173, proxy a /api) — desde la carpeta frontend
npm install
npm run dev
```

Opción A (recomendada para el demo): correr solo el backend en `http://localhost:8000` —
FastAPI sirve también el frontend ya compilado en `frontend/dist`.

Opción B (desarrollo del front): correr ambos y abrir http://localhost:5173.

Elegir un rol:
**Prevendedor · Oficina/Tracking · Facturador · Despachador · Gerencia**.

## Pruebas

```powershell
cd backend
pytest
```

Las pruebas cubren cada endpoint y las correlaciones entre funcionalidades:
una preventa creada desde el mapa del prevendedor aparece en el tracking, en el
dashboard del vendedor, en el prealisto del facturador y en la preliquidación
del despachador.

## Despliegue en Railway

1. **Subir a GitHub**

   ```powershell
   git remote add origin https://github.com/<tu-usuario>/<tu-repo>.git
   git branch -M main
   git push -u origin main
   ```

2. **Crear el proyecto en Railway** — New Project → *Deploy from GitHub repo* → elegir el repo.
   Railway detecta el `Dockerfile` y `railway.json`: compila el frontend con `npm ci`,
   lo empaqueta y lo sirve desde FastAPI en un solo servicio.

3. **Agregar PostgreSQL** — en el mismo proyecto: *New → Database → PostgreSQL*.
   Railway inyecta `DATABASE_URL` automáticamente; al arrancar la app crea las
   tablas y siembra los datos de muestra (7 rutas, pulperías, productos, pedidos).
   Sin la variable usa SQLite — solo para local.

4. **Generar dominio** — Settings → Networking → *Generate Domain*.
   La app escucha en `PORT` (Railway lo inyecta solo, por defecto 8000).

5. Entrar al dominio generado y hacer login con `admin` / `Admin123#!`.

## Recorrido sugerido del demo (10 min)

1. Ruta del prevendedor: mapa del viernes, proforma con "sardina 155 g", ticket.
2. Tracking: alerta "Ruta 7: última preventa hace horas".
3. Dashboard vendedor: efectividad y avance de meta con filtro por fechas.
4. Facturador: prealisto en cajas + unidades, impresión de facturas en serie, Excel.
5. Despachador: entrega total/parcial y preliquidación en vivo.
6. Gerencia: ventas del día, margen e incentivos con la regla del 80%.
