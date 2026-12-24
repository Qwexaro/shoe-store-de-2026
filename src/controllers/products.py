from typing import Literal
from fastapi import APIRouter, Header, Query
from database import get_connection
from src.controllers.auth import checkToken

router = APIRouter(prefix="/products", tags=["Products"])


@router.get("/")
async def get_products(
    column: Literal["name", "price"] = Query("name"),
    order: Literal["asc", "desc"] = Query("asc"),
    token: str | None = Header(default=None),
):
    if token:
        try:
            role = checkToken(token)
            if role != 3:
                return get_data(column, order)
        except Exception:
            pass

    return get_data("name", "asc")



def get_data(column: str, order: str):
    conn = get_connection()
    try:
        cursor = conn.cursor(as_dict=True)
        query = (
            "SELECT p.image, p.name, category.name AS 'category', p.description, "
            "producer.name AS 'producer', supplier.name AS 'supplier', p.price, "
            "units.value AS 'unit', p.amount, p.discount "
            "FROM products p "
            "JOIN units ON units.id = p.unit_id "
            "JOIN supplier ON supplier.id = p.supplier_id "
            "JOIN producer ON producer.id = p.producer_id "
            "JOIN category ON category.id = p.category_id "
            f"ORDER BY p.{column} {order.upper()}"
        )

        cursor.execute(query)
        return cursor.fetchall()
    finally:
        conn.close()
