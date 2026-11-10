"""Pruebas de cada funcionalidad y de las correlaciones entre ellas:
una preventa creada en el mapa debe aparecer en el tracking, en el dashboard,
en el prealisto del facturador y en la preliquidación del despachador."""

import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

TEST_DB = os.path.join(os.path.dirname(__file__), "test_cajina.db")
if os.path.exists(TEST_DB):
    os.remove(TEST_DB)
os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB}"

from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

client = TestClient(app)


def test_login():
    r = client.post("/api/login", json={"usuario": "admin", "clave": "Admin123#!"})
    assert r.status_code == 200
    assert r.json()["ok"] is True
    r = client.post("/api/login", json={"usuario": "admin", "clave": "mala"})
    assert r.status_code == 401
    r = client.post("/api/login", json={"usuario": "otro", "clave": "Admin123#!"})
    assert r.status_code == 401


def test_meta():
    r = client.get("/api/meta")
    assert r.status_code == 200
    assert r.json()["empresa"] == "Comercial Cajina"


def test_vendedores_tracking_campos():
    r = client.get("/api/vendedores")
    assert r.status_code == 200
    data = r.json()
    assert len(data) >= 6
    for v in data:
        for campo in ("visitados_hoy", "pendientes", "monto", "ultima_preventa",
                      "horas_sin_preventa", "avance_meta"):
            assert campo in v, campo
    # La alerta del demo: Ruta 7 sin preventas hace horas
    r7 = next(v for v in data if v["ruta"] == "Ruta 7")
    assert r7["horas_sin_preventa"] >= 4


def test_clientes_de_ruta_viernes():
    vendedores = client.get("/api/vendedores").json()
    r3 = next(v for v in vendedores if v["ruta"] == "Ruta 3")
    r = client.get(f"/api/vendedores/{r3['id']}/clientes")
    assert r.status_code == 200
    clientes = r.json()
    assert len(clientes) == 11
    estados = {c["estado"] for c in clientes}
    assert estados <= {"pendiente", "sin_pedido", "con_pedido"}
    assert "con_pedido" in estados and "pendiente" in estados


def test_buscar_productos_sardina_155():
    r = client.get("/api/productos", params={"q": "sardina"})
    assert r.status_code == 200
    nombres = [p["presentacion"] for p in r.json()]
    assert "lata 155 g" in nombres
    assert all("sardina" in p["nombre"].lower() or "155" in p["presentacion"]
               for p in r.json())


def test_buscar_cliente_duplicado():
    r = client.get("/api/clientes", params={"q": "Doña Marta"})
    assert r.status_code == 200
    assert any(c["ruta"] for c in r.json())


def test_crud_clientes_crear_editar_eliminar():
    vendedores = client.get("/api/vendedores").json()
    r5 = next(v for v in vendedores if v["ruta"] == "Ruta 5")
    cartera_antes = r5["cartera_total"]

    # Crear
    r = client.post("/api/clientes", json={
        "nombre": "Pulpería El Progreso", "barrio": "Villa Fraternidad",
        "vendedor_id": r5["id"]})
    assert r.status_code == 201
    nuevo = r.json()
    assert nuevo["ruta"] == "Ruta 5"
    assert nuevo["estado"] == "pendiente"
    assert nuevo["lat"] != 0 and nuevo["lng"] != 0
    # correlación: aparece en los clientes de la ruta
    cli = client.get(f"/api/vendedores/{r5['id']}/clientes").json()
    assert any(c["id"] == nuevo["id"] for c in cli)
    # correlación: la cartera del vendedor crece
    r5b = next(v for v in client.get("/api/vendedores").json()
               if v["ruta"] == "Ruta 5")
    assert r5b["cartera_total"] == cartera_antes + 1

    # Editar (cambiar nombre y mover a Ruta 4)
    r4 = next(v for v in vendedores if v["ruta"] == "Ruta 4")
    r = client.put(f"/api/clientes/{nuevo['id']}", json={
        "nombre": "Pulpería El Progreso 2", "barrio": "Barrio Nuevo",
        "vendedor_id": r4["id"]})
    assert r.status_code == 200
    assert r.json()["nombre"] == "Pulpería El Progreso 2"
    assert r.json()["ruta"] == "Ruta 4"

    # Eliminar (sin pedidos → permitido)
    r = client.delete(f"/api/clientes/{nuevo['id']}")
    assert r.status_code == 200
    cli = client.get(f"/api/vendedores/{r4['id']}/clientes").json()
    assert not any(c["id"] == nuevo["id"] for c in cli)


def test_crud_cliente_duplicado_409_y_forzar():
    vendedores = client.get("/api/vendedores").json()
    r2 = next(v for v in vendedores if v["ruta"] == "Ruta 2")

    # Nombre casi igual a uno existente → 409 con la ruta donde ya existe
    r = client.post("/api/clientes", json={
        "nombre": "Pulpería Doña Carmen", "barrio": "Otro barrio",
        "vendedor_id": r2["id"]})
    assert r.status_code == 409
    det = r.json()["detail"]
    assert "ya existe" in det["mensaje"]
    assert det["duplicados"][0]["ruta"]

    # Con forzar=true sí se crea
    r = client.post("/api/clientes", json={
        "nombre": "Pulpería Doña Carmen", "barrio": "Otro barrio",
        "vendedor_id": r2["id"], "forzar": True})
    assert r.status_code == 201
    client.delete(f"/api/clientes/{r.json()['id']}")


def test_crud_cliente_con_pedidos_no_se_elimina():
    # Cliente con preventa/factura asociada → el DELETE se bloquea
    vendedores = client.get("/api/vendedores").json()
    r3 = next(v for v in vendedores if v["ruta"] == "Ruta 3")
    cli = client.get(f"/api/vendedores/{r3['id']}/clientes").json()
    con_pedido = next(c for c in cli if c["estado"] == "con_pedido")
    r = client.delete(f"/api/clientes/{con_pedido['id']}")
    assert r.status_code == 400
    assert "preventas" in r.json()["detail"]

    # Editar sí está permitido aunque tenga pedidos
    r = client.put(f"/api/clientes/{con_pedido['id']}", json={
        "nombre": con_pedido["nombre"], "barrio": "Barrio Editado",
        "vendedor_id": r3["id"], "forzar": True})
    assert r.status_code == 200
    assert r.json()["barrio"] == "Barrio Editado"


def test_crud_cliente_errores():
    vendedores = client.get("/api/vendedores").json()
    r = client.post("/api/clientes", json={
        "nombre": "X", "vendedor_id": 99999})
    assert r.status_code == 404
    r = client.post("/api/clientes", json={
        "nombre": "   ", "vendedor_id": vendedores[0]["id"]})
    assert r.status_code == 400
    r = client.delete("/api/clientes/99999")
    assert r.status_code == 404


def test_dashboard_vendedor_y_filtro_fechas():
    vendedores = client.get("/api/vendedores").json()
    r3 = next(v for v in vendedores if v["ruta"] == "Ruta 3")
    r = client.get(f"/api/vendedores/{r3['id']}/dashboard")
    d = r.json()
    assert d["efectividad"] == round(30 / 80 * 100, 2)  # 37.5
    assert d["meta"] == 14000
    # filtro por rango de fechas: fecha futura sin ventas
    r2 = client.get(f"/api/vendedores/{r3['id']}/dashboard",
                    params={"desde": "2030-01-01"})
    assert r2.json()["vendido"] == 0


def test_pedido_cascada_tracking_prealisto_entrega():
    vendedores = client.get("/api/vendedores").json()
    r3 = next(v for v in vendedores if v["ruta"] == "Ruta 3")
    clientes = client.get(f"/api/vendedores/{r3['id']}/clientes").json()
    pend = next(c for c in clientes if c["estado"] == "pendiente")
    sardina = next(p for p in client.get("/api/productos", params={"q": "sardina"}).json()
                   if p["presentacion"] == "lata 155 g")
    monto_antes = next(v for v in client.get("/api/vendedores").json()
                       if v["ruta"] == "Ruta 3")["monto"]

    # 1. El prevendedor crea la preventa desde el mapa
    r = client.post("/api/pedidos", json={
        "cliente_id": pend["id"],
        "items": [{"producto_id": sardina["id"], "cantidad": 10}]})
    assert r.status_code == 200
    ped = r.json()
    assert ped["total"] == sardina["precio"] * 10
    assert ped["fecha_entrega"] == "lunes"
    assert ped["factura"].startswith("F-")

    # 2. Correlación: el cliente pasa a "con_pedido" en el mapa
    clientes2 = client.get(f"/api/vendedores/{r3['id']}/clientes").json()
    assert next(c for c in clientes2 if c["id"] == pend["id"])["estado"] == "con_pedido"

    # 3. Correlación: el tracking refleja el monto nuevo
    monto_despues = next(v for v in client.get("/api/vendedores").json()
                         if v["ruta"] == "Ruta 3")["monto"]
    assert monto_despues == monto_antes + ped["total"]

    # 4. Correlación: la factura aparece en el prealisto del facturador
    camion = client.get("/api/camiones").json()[0]
    pre = client.post("/api/prealisto",
                      json={"rutas": ["Ruta 3"], "camion_id": camion["id"]})
    assert pre.status_code == 200
    assert any(f["numero"] == ped["factura"] for f in pre.json()["facturas"])
    # cajas + unidades: 10 unid. de sardina (48/caja) = 0 cajas + 10 unid.
    linea = next(l for l in pre.json()["lineas"] if "155 g" in l["producto"])
    assert linea["cajas"] * 48 + linea["unidades_sueltas"] == linea["unidades"]

    # 5. Correlación: el despachador la marca como entrega parcial
    fac = next(f for f in client.get("/api/entregas").json()
               if f["numero"] == ped["factura"])
    r = client.post(f"/api/entregas/{fac['id']}",
                    json={"tipo": "parcial", "devolucion": 100})
    assert r.json()["estado_entrega"] == "parcial"
    res = client.get("/api/entregas/resumen").json()
    assert res["devolucion"] >= 100
    assert res["efectivo_esperado"] == res["monto"] - res["devolucion"]

    # 6. La entrega parcial ya no sale en el siguiente prealisto
    pre2 = client.post("/api/prealisto",
                       json={"rutas": ["Ruta 3"], "camion_id": camion["id"]})
    assert not any(f["numero"] == ped["factura"] for f in pre2.json()["facturas"])


def test_prealisto_cajas_mas_unidades():
    camion = client.get("/api/camiones").json()[0]
    r = client.post("/api/prealisto",
                    json={"rutas": ["Ruta 1", "Ruta 2", "Ruta 3"],
                          "camion_id": camion["id"]})
    assert r.status_code == 200
    d = r.json()
    assert d["camion"]["nombre"].startswith("Camión")
    for l in d["lineas"]:
        assert l["unidades"] == l["cajas"] * l["unidades_por_caja"] + l["unidades_sueltas"]


def test_entrega_invalida():
    r = client.post("/api/entregas/99999", json={"tipo": "total"})
    assert r.status_code == 404
    fac = client.get("/api/entregas").json()[0]
    r = client.post(f"/api/entregas/{fac['id']}", json={"tipo": "quizás"})
    assert r.status_code == 400


def test_resumen_entregas_consistente():
    r = client.get("/api/entregas/resumen")
    d = r.json()
    assert d["facturas"] == d["totales"] + d["parciales"] + d["pendientes"]
    assert len(d["entregadas_geo"]) == d["facturas"]


def test_gerencia_regla_80():
    r = client.get("/api/gerencia")
    assert r.status_code == 200
    g = r.json()
    assert g["meta_empresa_mes"] == 500000
    assert g["umbral_incentivo"] == 400000
    assert len(g["ventas_por_ruta"]) >= 6
    assert len(g["incentivos"]) >= 6
    for i in g["incentivos"]:
        assert i["sobre_umbral"] == (i["vendido_mes"] >= i["meta_individual"] * 0.8)
    assert 0 < g["margen_pct"] < 100
