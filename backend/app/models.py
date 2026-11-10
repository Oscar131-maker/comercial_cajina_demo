from sqlalchemy import Column, Integer, String, Float, ForeignKey
from sqlalchemy.orm import relationship
from .database import Base


class Vendedor(Base):
    __tablename__ = "vendedores"
    id = Column(Integer, primary_key=True)
    ruta = Column(String, unique=True, nullable=False)      # "Ruta 3"
    nombre = Column(String, nullable=False)
    dia = Column(String, default="")                        # "Viernes"
    telefono = Column(String, default="")
    cartera_total = Column(Integer, default=0)              # clientes asignados
    visitados_hoy = Column(Integer, default=0)
    meta_dia = Column(Float, default=0)                     # meta de venta del dia (C$)
    vendido_mes = Column(Float, default=0)                  # acumulado del mes (C$)
    ultima_preventa = Column(String, default="—")
    ping_lat = Column(Float, default=12.1150)
    ping_lng = Column(Float, default=-86.2660)
    clientes = relationship("Cliente", back_populates="vendedor")


class Cliente(Base):
    __tablename__ = "clientes"
    id = Column(Integer, primary_key=True)
    nombre = Column(String, nullable=False)
    barrio = Column(String, default="")
    lat = Column(Float, default=0)
    lng = Column(Float, default=0)
    estado = Column(String, default="pendiente")            # pendiente | sin_pedido | con_pedido
    visitado_at = Column(String, default="")
    vendedor_id = Column(Integer, ForeignKey("vendedores.id"))
    vendedor = relationship("Vendedor", back_populates="clientes")


class Producto(Base):
    __tablename__ = "productos"
    id = Column(Integer, primary_key=True)
    nombre = Column(String, nullable=False)
    presentacion = Column(String, default="")
    categoria = Column(String, default="")
    unidades_por_caja = Column(Integer, default=1)
    precio = Column(Float, default=0)
    costo = Column(Float, default=0)


class Pedido(Base):
    __tablename__ = "pedidos"
    id = Column(Integer, primary_key=True)
    cliente_id = Column(Integer, ForeignKey("clientes.id"))
    vendedor_id = Column(Integer, ForeignKey("vendedores.id"))
    fecha = Column(String, default="")                      # "2026-11-09"
    hora = Column(String, default="")                       # "10:58 a. m."
    total = Column(Float, default=0)
    items = relationship("PedidoItem", back_populates="pedido", cascade="all, delete-orphan")


class PedidoItem(Base):
    __tablename__ = "pedido_items"
    id = Column(Integer, primary_key=True)
    pedido_id = Column(Integer, ForeignKey("pedidos.id"))
    producto_id = Column(Integer, ForeignKey("productos.id"))
    cantidad = Column(Integer, default=0)                   # en unidades
    precio_unit = Column(Float, default=0)
    pedido = relationship("Pedido", back_populates="items")


class Factura(Base):
    __tablename__ = "facturas"
    id = Column(Integer, primary_key=True)
    numero = Column(String, unique=True)                    # "F-0001"
    pedido_id = Column(Integer, ForeignKey("pedidos.id"))
    cliente_id = Column(Integer, ForeignKey("clientes.id"))
    vendedor_id = Column(Integer, ForeignKey("vendedores.id"))
    fecha = Column(String, default="")
    total = Column(Float, default=0)
    estado_entrega = Column(String, default="pendiente")    # pendiente | total | parcial
    devolucion = Column(Float, default=0)


class Camion(Base):
    __tablename__ = "camiones"
    id = Column(Integer, primary_key=True)
    nombre = Column(String, nullable=False)
    placa = Column(String, default="")
