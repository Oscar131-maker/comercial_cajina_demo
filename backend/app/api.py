import math
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session, joinedload

from . import models
from .database import get_db
from .seed import HOY

router = APIRouter(prefix="/api")

# Credenciales únicas del demo (sin registro ni gestión de usuarios)
DEMO_USUARIO = "admin"
DEMO_CLAVE = "Admin123#!"


class LoginIn(BaseModel):
    usuario: str
    clave: str


@router.post("/login")
def login(body: LoginIn):
    if body.usuario == DEMO_USUARIO and body.clave == DEMO_CLAVE:
        return {"ok": True, "usuario": {"nombre": "Administrador", "rol": "admin"}}
    raise HTTPException(401, "Usuario o contraseña incorrectos")

META_EMPRESA_MES = 500_000.0
PCT_UMBRAL_INCENTIVO = 0.8

HORAS = ["6:58 a. m.", "7:40 a. m.", "8:20 a. m.", "8:55 a. m.", "9:30 a. m.",
         "10:05 a. m.", "10:40 a. m.", "10:58 a. m.", "11:20 a. m.", "11:52 a. m.",
         "12:05 p. m.", "12:30 p. m.", "1:05 p. m.", "1:45 p. m.", "2:10 p. m."]


def _hora_a_min(h):
    """'10:58 a. m.' -> minutos desde medianoche."""
    try:
        t, m = h.strip().rsplit(" ", 2)[0], h.strip()[-5:]
        hh, mm = t.split(":")
        hh = int(hh) % 12 + (12 if m.startswith("p") else 0)
        return hh * 60 + int(mm)
    except Exception:
        return -1


def _cliente_json(c):
    return {"id": c.id, "nombre": c.nombre, "barrio": c.barrio,
            "lat": c.lat, "lng": c.lng, "estado": c.estado,
            "visitado_at": c.visitado_at, "vendedor_id": c.vendedor_id,
            "ruta": c.vendedor.ruta if c.vendedor else None}


def _item_json(i):
    return {"producto_id": i.producto_id, "cantidad": i.cantidad,
            "precio_unit": i.precio_unit, "importe": i.cantidad * i.precio_unit}


@router.get("/meta")
def meta():
    return {"empresa": "Comercial Cajina", "slogan": "Consumo masivo",
            "hoy": HOY, "moneda": "C$", "ciudad": "Managua, Nicaragua"}


@router.get("/vendedores")
def vendedores(db: Session = Depends(get_db)):
    """Tracking: por vendedor — visitados, pendientes, monto y hora de la última preventa."""
    out = []
    for v in db.query(models.Vendedor).order_by(models.Vendedor.ruta):
        clientes = db.query(models.Cliente).filter_by(vendedor_id=v.id)
        n_cli = clientes.count()
        atendidos = clientes.filter(models.Cliente.estado != "pendiente").count()
        monto = db.query(models.Pedido).filter_by(vendedor_id=v.id, fecha=HOY)
        monto = sum(p.total for p in monto)
        horas_preventa = [p.hora for p in
                          db.query(models.Pedido).filter_by(vendedor_id=v.id, fecha=HOY)]
        ultima = max(horas_preventa, key=_hora_a_min) if horas_preventa else v.ultima_preventa
        ahora = _hora_a_min("2:30 p. m.")  # hora "actual" del demo
        hace = ahora - _hora_a_min(ultima)
        out.append({
            "id": v.id, "ruta": v.ruta, "nombre": v.nombre, "dia": v.dia,
            "cartera_total": v.cartera_total, "visitados_hoy": v.visitados_hoy,
            "clientes_ruta": n_cli, "atendidos": atendidos,
            "pendientes": n_cli - atendidos,
            "monto": round(monto, 2), "meta_dia": v.meta_dia,
            "avance_meta": math.floor(monto / v.meta_dia * 10000) / 100 if v.meta_dia else 0,
            "ultima_preventa": ultima, "horas_sin_preventa": round(hace / 60, 1),
            "ping_lat": v.ping_lat, "ping_lng": v.ping_lng,
        })
    return out


@router.get("/vendedores/{vid}/clientes")
def clientes_de_ruta(vid: int, db: Session = Depends(get_db)):
    return [_cliente_json(c) for c in
            db.query(models.Cliente).filter_by(vendedor_id=vid)
            .order_by(models.Cliente.id)]


@router.get("/vendedores/{vid}/dashboard")
def dashboard_vendedor(vid: int, desde: str | None = None, hasta: str | None = None,
                       db: Session = Depends(get_db)):
    v = db.get(models.Vendedor, vid)
    if not v:
        raise HTTPException(404, "Vendedor no encontrado")
    q = db.query(models.Pedido).filter_by(vendedor_id=vid)
    if desde:
        q = q.filter(models.Pedido.fecha >= desde)
    if hasta:
        q = q.filter(models.Pedido.fecha <= hasta)
    pedidos = q.all()
    vendido = sum(p.total for p in pedidos)
    cartera = v.cartera_total or 1
    efectividad = round(v.visitados_hoy / cartera * 100, 2)
    return {
        "vendedor": v.nombre, "ruta": v.ruta,
        "visitados": v.visitados_hoy, "cartera_total": v.cartera_total,
        "pedidos": len(pedidos), "efectividad": efectividad,
        "vendido": round(vendido, 2), "meta": v.meta_dia,
        "avance_meta": math.floor(vendido / v.meta_dia * 10000) / 100 if v.meta_dia else 0,
        "desde": desde, "hasta": hasta,
    }


@router.get("/clientes")
def buscar_clientes(q: str = "", db: Session = Depends(get_db)):
    """Búsqueda de clientes — sirve para la alerta de duplicados."""
    clientes = db.query(models.Cliente).join(models.Vendedor)
    if q:
        clientes = clientes.filter(models.Cliente.nombre.ilike(f"%{q}%"))
    return [_cliente_json(c) for c in
            clientes.order_by(models.Cliente.nombre).limit(200)]


class ClienteIn(BaseModel):
    nombre: str
    barrio: str = ""
    vendedor_id: int
    lat: float | None = None
    lng: float | None = None
    forzar: bool = False  # crear aunque exista un nombre parecido


def _duplicados(db: Session, nombre: str, excluir_id: int | None = None):
    q = db.query(models.Cliente).filter(
        models.Cliente.nombre.ilike(f"%{nombre.strip()}%"))
    if excluir_id:
        q = q.filter(models.Cliente.id != excluir_id)
    return [_cliente_json(c) for c in q.limit(5)]


@router.post("/clientes", status_code=201)
def crear_cliente(body: ClienteIn, db: Session = Depends(get_db)):
    v = db.get(models.Vendedor, body.vendedor_id)
    if not v:
        raise HTTPException(404, "Vendedor/ruta no encontrado")
    if not body.nombre.strip():
        raise HTTPException(400, "El nombre es obligatorio")
    dups = _duplicados(db, body.nombre)
    if dups and not body.forzar:
        raise HTTPException(
            409,
            detail={
                "mensaje": f"Este cliente ya existe en la {dups[0]['ruta']}",
                "duplicados": dups,
            })
    # Si no mandan coordenadas, lo ubicamos cerca del centro de Managua
    # con un pequeño desfase determinista para que aparezca en el mapa.
    n = db.query(models.Cliente).count()
    lat = body.lat if body.lat is not None else 12.1364 + (n % 7) * 0.003
    lng = body.lng if body.lng is not None else -86.2659 - (n % 5) * 0.003
    c = models.Cliente(nombre=body.nombre.strip(), barrio=body.barrio.strip(),
                       lat=lat, lng=lng, estado="pendiente", vendedor_id=v.id)
    db.add(c)
    v.cartera_total += 1
    db.commit()
    return _cliente_json(c)


@router.put("/clientes/{cid}")
def actualizar_cliente(cid: int, body: ClienteIn, db: Session = Depends(get_db)):
    c = db.get(models.Cliente, cid)
    if not c:
        raise HTTPException(404, "Cliente no encontrado")
    v = db.get(models.Vendedor, body.vendedor_id)
    if not v:
        raise HTTPException(404, "Vendedor/ruta no encontrado")
    if not body.nombre.strip():
        raise HTTPException(400, "El nombre es obligatorio")
    dups = _duplicados(db, body.nombre, excluir_id=cid)
    if dups and not body.forzar:
        raise HTTPException(
            409,
            detail={
                "mensaje": f"Este cliente ya existe en la {dups[0]['ruta']}",
                "duplicados": dups,
            })
    if c.vendedor_id != v.id:
        db.get(models.Vendedor, c.vendedor_id).cartera_total -= 1
        v.cartera_total += 1
    c.nombre = body.nombre.strip()
    c.barrio = body.barrio.strip()
    if body.lat is not None:
        c.lat = body.lat
    if body.lng is not None:
        c.lng = body.lng
    c.vendedor_id = v.id
    db.commit()
    return _cliente_json(c)


@router.delete("/clientes/{cid}")
def eliminar_cliente(cid: int, db: Session = Depends(get_db)):
    c = db.get(models.Cliente, cid)
    if not c:
        raise HTTPException(404, "Cliente no encontrado")
    if db.query(models.Pedido).filter_by(cliente_id=cid).count() or \
            db.query(models.Factura).filter_by(cliente_id=cid).count():
        raise HTTPException(
            400, "No se puede eliminar: el cliente tiene preventas/facturas asociadas")
    v = db.get(models.Vendedor, c.vendedor_id)
    if v:
        v.cartera_total -= 1
    db.delete(c)
    db.commit()
    return {"eliminado": cid}


@router.get("/productos")
def productos(q: str = "", db: Session = Depends(get_db)):
    prod = db.query(models.Producto)
    if q:
        prod = prod.filter((models.Producto.nombre.ilike(f"%{q}%")) |
                           (models.Producto.presentacion.ilike(f"%{q}%")))
    return [{"id": p.id, "nombre": p.nombre, "presentacion": p.presentacion,
             "categoria": p.categoria, "unidades_por_caja": p.unidades_por_caja,
             "precio": p.precio, "costo": p.costo} for p in prod.order_by(models.Producto.nombre)]


class ItemIn(BaseModel):
    producto_id: int
    cantidad: int


class PedidoIn(BaseModel):
    cliente_id: int
    items: list[ItemIn]


@router.post("/pedidos")
def crear_pedido(body: PedidoIn, db: Session = Depends(get_db)):
    """El prevendedor levanta la preventa desde el mapa. Actualiza el estado del
    cliente, el contador del vendedor y crea la factura pendiente de entrega."""
    c = db.get(models.Cliente, body.cliente_id)
    if not c:
        raise HTTPException(404, "Cliente no encontrado")
    if not body.items:
        raise HTTPException(400, "La preventa no tiene productos")
    total = 0
    items = []
    for it in body.items:
        p = db.get(models.Producto, it.producto_id)
        if not p:
            raise HTTPException(404, f"Producto {it.producto_id} no existe")
        if it.cantidad <= 0:
            raise HTTPException(400, "Cantidad debe ser positiva")
        total += p.precio * it.cantidad
        items.append(models.PedidoItem(producto_id=p.id, cantidad=it.cantidad,
                                       precio_unit=p.precio))
    hora = (datetime.now().strftime("%I:%M %p").lstrip("0").lower()
            .replace("am", "a. m.").replace("pm", "p. m."))
    ped = models.Pedido(cliente_id=c.id, vendedor_id=c.vendedor_id, fecha=HOY,
                        hora=hora, total=round(total, 2), items=items)
    db.add(ped)
    db.flush()
    n = db.query(models.Factura).count() + 1
    fac = models.Factura(numero=f"F-{n:04d}", pedido_id=ped.id, cliente_id=c.id,
                         vendedor_id=c.vendedor_id, fecha=HOY, total=ped.total)
    db.add(fac)
    c.estado = "con_pedido"
    c.visitado_at = ped.hora
    v = db.get(models.Vendedor, c.vendedor_id)
    v.visitados_hoy += 1
    v.ultima_preventa = ped.hora
    db.commit()
    return {"id": ped.id, "factura": fac.numero, "cliente": c.nombre,
            "ruta": v.ruta, "total": ped.total, "hora": ped.hora,
            "fecha_entrega": "lunes",
            "items": [{"producto": db.get(models.Producto, i.producto_id).nombre
                       + " " + db.get(models.Producto, i.producto_id).presentacion,
                       "cantidad": i.cantidad, "precio_unit": i.precio_unit,
                       "importe": i.cantidad * i.precio_unit} for i in items]}


class VisitaIn(BaseModel):
    con_pedido: bool = False


@router.post("/clientes/{cid}/visita")
def marcar_visita(cid: int, body: VisitaIn, db: Session = Depends(get_db)):
    c = db.get(models.Cliente, cid)
    if not c:
        raise HTTPException(404, "Cliente no encontrado")
    c.estado = "con_pedido" if body.con_pedido else "sin_pedido"
    c.visitado_at = datetime.now().strftime("%I:%M %p").lstrip("0").lower() \
        .replace("am", "a. m.").replace("pm", "p. m.")
    db.get(models.Vendedor, c.vendedor_id).visitados_hoy += 1
    db.commit()
    return _cliente_json(c)


@router.get("/camiones")
def camiones(db: Session = Depends(get_db)):
    return [{"id": c.id, "nombre": c.nombre, "placa": c.placa}
            for c in db.query(models.Camion)]


def _factura_json(f, db):
    c = db.get(models.Cliente, f.cliente_id)
    v = db.get(models.Vendedor, f.vendedor_id)
    items = [{"producto": (db.get(models.Producto, i.producto_id).nombre + " " +
                           db.get(models.Producto, i.producto_id).presentacion),
              "cantidad": i.cantidad, "precio_unit": i.precio_unit,
              "importe": i.cantidad * i.precio_unit}
             for i in db.query(models.PedidoItem).filter_by(pedido_id=f.pedido_id)]
    return {"id": f.id, "numero": f.numero, "cliente": c.nombre, "barrio": c.barrio,
            "lat": c.lat, "lng": c.lng, "ruta": v.ruta, "vendedor": v.nombre,
            "fecha": f.fecha, "total": f.total, "items": items,
            "estado_entrega": f.estado_entrega, "devolucion": f.devolucion}


class PrealistoIn(BaseModel):
    rutas: list[str]
    camion_id: int


@router.post("/prealisto")
def prealisto(body: PrealistoIn, db: Session = Depends(get_db)):
    """Consolida las preventas de varias rutas en un solo listado para el camión,
    expresado en cajas más unidades (p. ej. 100 unid. / 48 por caja = 2 cajas + 4 unid.)."""
    camion = db.get(models.Camion, body.camion_id)
    if not camion:
        raise HTTPException(404, "Camión no encontrado")
    vend_ids = {v.id: v.ruta for v in
                db.query(models.Vendedor).filter(models.Vendedor.ruta.in_(body.rutas))}
    if not vend_ids:
        raise HTTPException(400, "Seleccione al menos una ruta válida")
    consolidado = {}
    facturas = []
    for f in db.query(models.Factura).filter(
            models.Factura.vendedor_id.in_(vend_ids.keys()),
            models.Factura.estado_entrega == "pendiente"):
        facturas.append(_factura_json(f, db))
        for it in db.query(models.PedidoItem).filter_by(pedido_id=f.pedido_id):
            p = db.get(models.Producto, it.producto_id)
            key = p.id
            d = consolidado.setdefault(key, {
                "producto": f"{p.nombre} {p.presentacion}",
                "unidades_por_caja": p.unidades_por_caja, "unidades": 0})
            d["unidades"] += it.cantidad
    lineas = []
    for d in consolidado.values():
        upc = max(d["unidades_por_caja"], 1)
        d["cajas"] = d["unidades"] // upc
        d["unidades_sueltas"] = d["unidades"] % upc
        lineas.append(d)
    lineas.sort(key=lambda x: x["producto"])
    return {"camion": {"id": camion.id, "nombre": camion.nombre, "placa": camion.placa},
            "rutas": sorted(vend_ids.values()), "lineas": lineas,
            "facturas": facturas, "total_facturas": len(facturas),
            "monto_total": round(sum(f["total"] for f in facturas), 2)}


@router.get("/entregas")
def entregas(db: Session = Depends(get_db)):
    return [_factura_json(f, db) for f in
            db.query(models.Factura).order_by(models.Factura.numero)]


class EntregaIn(BaseModel):
    tipo: str  # "total" | "parcial"
    devolucion: float = 0


@router.post("/entregas/{factura_id}")
def registrar_entrega(factura_id: int, body: EntregaIn, db: Session = Depends(get_db)):
    f = db.get(models.Factura, factura_id)
    if not f:
        raise HTTPException(404, "Factura no encontrada")
    if body.tipo not in ("total", "parcial", "pendiente"):
        raise HTTPException(400, "Tipo debe ser 'total', 'parcial' o 'pendiente'")
    f.estado_entrega = body.tipo
    f.devolucion = body.devolucion if body.tipo == "parcial" else 0
    db.commit()
    return _factura_json(f, db)


@router.get("/entregas/resumen")
def resumen_entregas(db: Session = Depends(get_db)):
    fac = db.query(models.Factura).all()
    n = len(fac)
    totales = [f for f in fac if f.estado_entrega == "total"]
    parciales = [f for f in fac if f.estado_entrega == "parcial"]
    devolucion = sum(f.devolucion for f in parciales)
    monto = sum(f.total for f in fac)
    return {"facturas": n, "monto": round(monto, 2),
            "totales": len(totales), "parciales": len(parciales),
            "pendientes": n - len(totales) - len(parciales),
            "devolucion": round(devolucion, 2),
            "efectivo_esperado": round(monto - devolucion, 2),
            "entregadas_geo": [{"lat": db.get(models.Cliente, f.cliente_id).lat,
                                "lng": db.get(models.Cliente, f.cliente_id).lng,
                                "estado": f.estado_entrega} for f in fac]}


@router.get("/gerencia")
def gerencia(db: Session = Depends(get_db)):
    """Módulo gerencial: ventas del día por ruta, meta de la empresa, margen e
    incentivos con la regla del 80%."""
    por_ruta = []
    vendido_dia = 0.0
    costo_dia = 0.0
    for v in db.query(models.Vendedor).order_by(models.Vendedor.ruta):
        monto = 0.0
        costo = 0.0
        for p in db.query(models.Pedido).filter_by(vendedor_id=v.id, fecha=HOY):
            monto += p.total
            for it in p.items:
                prod = db.get(models.Producto, it.producto_id)
                costo += prod.costo * it.cantidad
        vendido_dia += monto
        costo_dia += costo
        por_ruta.append({"ruta": v.ruta, "vendedor": v.nombre, "vendido": round(monto, 2),
                         "meta": v.meta_dia,
                         "avance": round(monto / v.meta_dia * 100, 1) if v.meta_dia else 0})
    margen = round((vendido_dia - costo_dia) / vendido_dia * 100, 1) if vendido_dia else 0

    vendidos = db.query(models.Vendedor).order_by(models.Vendedor.vendido_mes.desc()).all()
    total_mes = sum(v.vendido_mes for v in vendidos)
    meta_ind = META_EMPRESA_MES / len(vendidos) if vendidos else META_EMPRESA_MES
    incentivos = [{"vendedor": v.nombre, "ruta": v.ruta,
                   "vendido_mes": v.vendido_mes,
                   "meta_individual": round(meta_ind, 2),
                   "avance": round(v.vendido_mes / meta_ind * 100, 1),
                   "sobre_umbral": v.vendido_mes >= meta_ind * PCT_UMBRAL_INCENTIVO}
                  for v in vendidos]
    return {
        "ventas_por_ruta": por_ruta,
        "vendido_dia": round(vendido_dia, 2),
        "meta_dia_empresa": round(sum(v.meta_dia for v in
                                      db.query(models.Vendedor)), 2),
        "avance_dia_empresa": round(
            vendido_dia / sum(v.meta_dia for v in db.query(models.Vendedor)) * 100, 1),
        "margen_pct": margen,
        "meta_empresa_mes": META_EMPRESA_MES,
        "umbral_incentivo": META_EMPRESA_MES * PCT_UMBRAL_INCENTIVO,
        "vendido_mes": round(total_mes, 2),
        "avance_mes": round(total_mes / META_EMPRESA_MES * 100, 1),
        "sobre_umbral_empresa": total_mes >= META_EMPRESA_MES * PCT_UMBRAL_INCENTIVO,
        "incentivos": incentivos,
    }
