"""Datos de muestra de Comercial Cajina: rutas, pulperias de Managua, productos,
preventas, facturas y entregas. Determinista para que el demo siempre cuente
la misma historia."""

import math
from functools import lru_cache

from . import models

HOY = "2026-11-09"

PRODUCTOS = [
    # nombre, presentacion, categoria, unid/caja, precio, costo
    ("Sardina en tomate", "lata 155 g", "Enlatados", 48, 26, 19),
    ("Sardina en tomate", "lata 425 g", "Enlatados", 24, 68, 52),
    ("Sardina en aceite", "lata 155 g", "Enlatados", 48, 28, 21),
    ("Atún en agua", "lata 170 g", "Enlatados", 48, 42, 33),
    ("Jugo naranja", "caja 1 L", "Jugos", 12, 38, 29),
    ("Jugo manzana", "caja 1 L", "Jugos", 12, 38, 29),
    ("Jugo tropical", "tetra 250 ml", "Jugos", 24, 9, 6),
    ("Néctar durazno", "tetra 250 ml", "Jugos", 24, 9, 6),
    ("Galleta María", "paquete 200 g", "Galletas", 30, 22, 16),
    ("Galleta Chiky", "fresa, unidad", "Galletas", 60, 5, 3),
    ("Galleta soda", "paquete 8 und", "Galletas", 24, 18, 13),
    ("Galleta rellena vainilla", "unidad", "Galletas", 60, 6, 4),
    ("Arroz 80/20", "libra", "Granos", 40, 16, 12),
    ("Frijol rojo de seda", "libra", "Granos", 40, 34, 27),
    ("Aceite vegetal", "litro", "Abarrotes", 12, 58, 46),
    ("Azúcar refinada", "libra", "Abarrotes", 40, 14, 10),
    ("Pasta espagueti", "paquete 400 g", "Abarrotes", 20, 20, 15),
    ("Café molido", "bolsa 250 g", "Abarrotes", 24, 74, 58),
    ("Refresco cola", "botella 1.5 L", "Bebidas", 12, 42, 33),
    ("Agua purificada", "botella 1 L", "Bebidas", 24, 12, 8),
]

# (ruta, nombre, dia, cartera, visitados, meta_dia, vendido_mes, ultima_preventa, lat, lng)
VENDEDORES = [
    ("Ruta 1", "José Ramírez", "Lunes", 64, 41, 16000, 92000, "1:45 p. m.", 12.1508, -86.2871),
    ("Ruta 2", "María José Talavera", "Lunes", 57, 44, 16000, 88000, "2:10 p. m.", 12.1207, -86.2369),
    ("Ruta 3", "Denis Obando", "Viernes", 80, 30, 14000, 76000, "10:58 a. m.", 12.1364, -86.2664),
    ("Ruta 4", "Carlos López", "Martes", 61, 38, 15000, 81500, "12:40 p. m.", 12.1033, -86.2521),
    ("Ruta 5", "Ana María Solís", "Miércoles", 55, 36, 14000, 69800, "1:05 p. m.", 12.1326, -86.2971),
    ("Ruta 6", "Luis Herrera", "Viernes", 49, 34, 14000, 74200, "11:52 a. m.", 12.1173, -86.2833),
    ("Ruta 7", "Pedro Castillo", "Jueves", 70, 12, 15000, 60400, "6:58 a. m.", 12.0840, -86.2390),
]

# (ruta, nombre, barrio, lat, lng, estado, visitado_at, monto_pedido o None)
CLIENTES = [
    # Ruta 3 — viernes: la ruta del mapa del demo (11 clientes, 6 con preventa = C$20,000)
    ("Ruta 3", "Pulpería Doña Marta", "Barrio Domitila Lugo", 12.1298, -86.2702, "con_pedido", "8:20 a. m.", 3200),
    ("Ruta 3", "Pulpería La Esquina", "Barrio Largo Espada", 12.1341, -86.2640, "con_pedido", "8:55 a. m.", 2800),
    ("Ruta 3", "Pulpería El Buen Precio", "Barrio Monseñor Lezcano", 12.1379, -86.2594, "con_pedido", "9:30 a. m.", 3900),
    ("Ruta 3", "Pulpería San Judas", "Barrio San Judas", 12.1402, -86.2725, "con_pedido", "10:05 a. m.", 2100),
    ("Ruta 3", "Pulpería Los Ángeles", "Barrio Los Ángeles", 12.1437, -86.2661, "con_pedido", "10:40 a. m.", 4500),
    ("Ruta 3", "Mini Súper El Torogoz", "Barrio Waspan Norte", 12.1476, -86.2599, "con_pedido", "10:58 a. m.", 3500),
    ("Ruta 3", "Pulpería Mi Familia", "Barrio Cristo del Rosario", 12.1312, -86.2761, "pendiente", "", None),
    ("Ruta 3", "Pulpería Don Chepe", "Barrio Edgar Munguía", 12.1350, -86.2810, "pendiente", "", None),
    ("Ruta 3", "Pulpería La Bendición", "Colonia Centroamérica", 12.1255, -86.2678, "pendiente", "", None),
    ("Ruta 3", "Pulpería El Encanto", "Barrio Santa Ana", 12.1389, -86.2548, "pendiente", "", None),
    ("Ruta 3", "Venta Doña Rosa", "Barrio Ducualí", 12.1445, -86.2735, "pendiente", "", None),
    # Ruta 1 — Ciudad Sandino / Bello Horizonte
    ("Ruta 1", "Pulpería Hermanos Ruiz", "Ciudad Sandino", 12.1521, -86.2902, "con_pedido", "11:20 a. m.", 2600),
    ("Ruta 1", "Pulpería El Rosario", "Bello Horizonte", 12.1191, -86.3002, "sin_pedido", "12:05 p. m.", None),
    ("Ruta 1", "Venta La Providencia", "Bello Horizonte Et. 3", 12.1164, -86.2955, "con_pedido", "1:45 p. m.", 3100),
    ("Ruta 1", "Pulpería Chepita", "Reparto Villa Catalina", 12.1098, -86.2890, "pendiente", "", None),
    # Ruta 2 — Mercado Oriental / Ciudad Jardín
    ("Ruta 2", "Pulpería Doña Carmen", "Mercado Oriental", 12.1221, -86.2365, "con_pedido", "12:30 p. m.", 2400),
    ("Ruta 2", "Mini Súper San Miguel", "Ciudad Jardín", 12.1289, -86.2291, "sin_pedido", "1:15 p. m.", None),
    ("Ruta 2", "Pulpería La 39", "Barrio San Sebastián", 12.1187, -86.2478, "con_pedido", "2:10 p. m.", 2900),
    ("Ruta 2", "Pulpería El Portillo", "Colonia Morazán", 12.1255, -86.2421, "pendiente", "", None),
    # Ruta 4 — Linda Vista / Reparto Shick
    ("Ruta 4", "Pulpería El Triángulo", "Linda Vista Et. 2", 12.1042, -86.2505, "con_pedido", "11:45 a. m.", 2200),
    ("Ruta 4", "Pulpería San Antonio", "Reparto Shick", 12.0988, -86.2467, "pendiente", "", None),
    ("Ruta 4", "Venta Mi Ranchito", "Barrio El Calvario", 12.1011, -86.2578, "pendiente", "", None),
    # Ruta 5 — Los Robles / Altamira
    ("Ruta 5", "Pulpería La Colmena", "Los Robles", 12.1335, -86.2945, "con_pedido", "11:30 a. m.", 3400),
    ("Ruta 5", "Mini Súper La Fuente", "Altamira", 12.1278, -86.2762, "con_pedido", "1:05 p. m.", 2800),
    ("Ruta 5", "Pulpería Don Wilfredo", "Planes de Altamira", 12.1244, -86.2831, "pendiente", "", None),
    # Ruta 6 — viernes, cinturón de mercados
    ("Ruta 6", "Pulpería El Gallo", "Mercado Huembes", 12.1145, -86.2805, "con_pedido", "10:15 a. m.", 2700),
    ("Ruta 6", "Pulpería Las Mercedes", "Mercado Iván Montenegro", 12.1203, -86.2889, "con_pedido", "11:52 a. m.", 3300),
    ("Ruta 6", "Venta La Esperanza", "Barrio Hialeah", 12.1168, -86.2745, "pendiente", "", None),
    ("Ruta 6", "Pulpería La Escondida", "Barrio Jorge Dimitrov", 12.1241, -86.2695, "pendiente", "", None),
    # Ruta 7 — sur, la ruta "apagada" del tracking
    ("Ruta 7", "Pulpería Doña Isabel", "7 Sur", 12.0851, -86.2395, "con_pedido", "6:58 a. m.", 1200),
    ("Ruta 7", "Venta San Rafael", "Villa San Rafael", 12.0789, -86.2334, "sin_pedido", "7:40 a. m.", None),
    ("Ruta 7", "Pulpería El Amanecer", "Reparto San Cayetano", 12.0922, -86.2441, "pendiente", "", None),
]

CAMIONES = [
    ("Camión 1 · Isuzu", "M 081-234"),
    ("Camión 2 · Hino", "M 145-678"),
    ("Camión 3 · Toyota Dyna", "M 209-441"),
]

HORAS_PREVENTA = ["8:20 a. m.", "8:55 a. m.", "9:30 a. m.", "10:05 a. m.",
                  "10:40 a. m.", "10:58 a. m.", "11:20 a. m.", "11:45 a. m.",
                  "11:52 a. m.", "12:05 p. m.", "12:30 p. m.", "1:05 p. m.",
                  "1:15 p. m.", "1:45 p. m.", "2:10 p. m."]

ESTADO_ENTREGA = ["pendiente", "total", "total", "total", "parcial", "total",
                  "pendiente", "total", "parcial", "pendiente"]  # se repite


def _items_para_monto(precios, monto):
    """Elige unidades de productos cuyo importe total sea exactamente `monto`
    (combinacion con monedas, precios enteros en C$)."""
    precios = sorted(set(int(p) for p in precios))

    @lru_cache(maxsize=None)
    def solve(restante):
        if restante == 0:
            return ()
        if restante < 0:
            return None
        mejor = None
        for p in precios:
            sub = solve(restante - p)
            if sub is not None and (mejor is None or len(sub) + 1 < len(mejor)):
                mejor = (p,) + sub
        return mejor

    sol = solve(int(monto))
    assert sol is not None, f"Monto {monto} no representable con precios {precios}"
    items = {}
    for p in sol:
        items[p] = items.get(p, 0) + 1
    return items


def seed(db):
    if db.query(models.Vendedor).count() > 0:
        return

    precio_a_producto = {}
    productos = []
    for nombre, pres, cat, upc, precio, costo in PRODUCTOS:
        p = models.Producto(nombre=nombre, presentacion=pres, categoria=cat,
                            unidades_por_caja=upc, precio=precio, costo=costo)
        db.add(p)
        productos.append(p)
        precio_a_producto.setdefault(precio, p)
    db.flush()

    ruta_a_vendedor = {}
    for ruta, nombre, dia, cartera, visit, meta, mes, ult, lat, lng in VENDEDORES:
        v = models.Vendedor(ruta=ruta, nombre=nombre, dia=dia, telefono="8" + str(hash(nombre) % 10**7).zfill(7),
                            cartera_total=cartera, visitados_hoy=visit, meta_dia=meta,
                            vendido_mes=mes, ultima_preventa=ult, ping_lat=lat, ping_lng=lng)
        db.add(v)
        db.flush()
        ruta_a_vendedor[ruta] = v

    for nombre, placa in CAMIONES:
        db.add(models.Camion(nombre=nombre, placa=placa))

    n_factura = 1
    precios = list(precio_a_producto.keys())
    for i, (ruta, nombre, barrio, lat, lng, estado, visitado_at, monto) in enumerate(CLIENTES):
        v = ruta_a_vendedor[ruta]
        c = models.Cliente(nombre=nombre, barrio=barrio, lat=lat, lng=lng,
                           estado=estado, visitado_at=visitado_at, vendedor_id=v.id)
        db.add(c)
        db.flush()
        if estado == "con_pedido" and monto:
            ped = models.Pedido(cliente_id=c.id, vendedor_id=v.id, fecha=HOY,
                                hora=visitado_at or HORAS_PREVENTA[i % len(HORAS_PREVENTA)],
                                total=float(monto))
            db.add(ped)
            db.flush()
            for precio, cantidad in sorted(_items_para_monto(precios, monto).items()):
                db.add(models.PedidoItem(pedido_id=ped.id,
                                         producto_id=precio_a_producto[precio].id,
                                         cantidad=cantidad, precio_unit=precio))
            dev = round(monto * 0.35, 2) if ESTADO_ENTREGA[n_factura % len(ESTADO_ENTREGA)] == "parcial" else 0
            db.add(models.Factura(numero=f"F-{n_factura:04d}", pedido_id=ped.id,
                                  cliente_id=c.id, vendedor_id=v.id, fecha=HOY,
                                  total=float(monto),
                                  estado_entrega=ESTADO_ENTREGA[n_factura % len(ESTADO_ENTREGA)],
                                  devolucion=dev))
            n_factura += 1

    db.commit()
