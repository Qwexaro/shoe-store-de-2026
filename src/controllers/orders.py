from fastapi import APIRouter, Header, HTTPException
from pydantic import BaseModel
from database import get_connection
from src.models.order_payload import OrderPayload
from src.controllers.auth import checkToken
from datetime import datetime

router = APIRouter(prefix="/orders", tags=["Orders"])

def normalize_sql_date(date_str: str, field_name: str) -> str:
    cleaned = date_str.strip()
    for fmt in ("%Y-%m-%d", "%d.%m.%Y"):
        try:
            dt = datetime.strptime(cleaned, fmt)
            return dt.strftime("%Y-%m-%d")
        except ValueError:
            continue
    raise HTTPException(
        status_code=400,
        detail=f"Неверный формат поля «{field_name}». Используйте календарь или формат ДД.ММ.ГГГГ.",
    )


def require_manager_or_admin(token: str | None) -> int:
    if not token:
        raise HTTPException(status_code=401, detail="Требуется авторизация")
    role = checkToken(token)
    if role not in (1, 2):
        raise HTTPException(
            status_code=403,
            detail="Доступ запрещен. Просмотр заказов доступен только менеджеру и администратору.",
        )
    return role


def require_admin(token: str | None) -> None:
    role = require_manager_or_admin(token)
    if role != 1:
        raise HTTPException(
            status_code=403,
            detail="Доступ запрещен. Изменение и удаление заказов доступно только администратору.",
        )


@router.get("/")
async def get_orders(token: str | None = Header(default=None)):
    require_manager_or_admin(token)
    conn = get_connection()
    try:
        cursor = conn.cursor(as_dict=True)
        query = (
            "SELECT o.order_number, o.order_date, o.delivery_date, "
            "o.dp_id, ISNULL(dp.address, 'Не указан') AS delivery_address, "
            "o.status_id, ISNULL(s.name, 'Не указан') AS status_name, "
            "o.code, o.client_id "
            "FROM orders o "
            "LEFT JOIN delivery_points dp ON dp.id = o.dp_id "
            "LEFT JOIN status s ON s.id = o.status_id "
            "ORDER BY o.order_number ASC"
        )
        cursor.execute(query)
        orders = cursor.fetchall()

        # Подтягиваем артикулы товаров из order_items для каждого заказа
        cursor.execute("SELECT order_number, LTRIM(RTRIM(article)) AS article FROM order_items")
        items = cursor.fetchall()

        articles_by_order: dict[int, list[str]] = {}
        for item in items:
            num = item["order_number"]
            articles_by_order.setdefault(num, []).append(item["article"])

        for order in orders:
            num = order["order_number"]
            order["order_date"] = str(order["order_date"])
            order["delivery_date"] = str(order["delivery_date"])
            order["items_articles"] = ", ".join(articles_by_order.get(num, []))

        return orders
    finally:
        conn.close()


@router.get("/dictionaries")
async def get_order_dictionaries(token: str | None = Header(default=None)):
    require_manager_or_admin(token)
    conn = get_connection()
    try:
        cursor = conn.cursor(as_dict=True)
        cursor.execute("SELECT id, name FROM status ORDER BY id")
        statuses = cursor.fetchall()

        cursor.execute("SELECT id, address FROM delivery_points ORDER BY id")
        delivery_points = cursor.fetchall()

        return {
            "statuses": statuses,
            "delivery_points": delivery_points,
        }
    finally:
        conn.close()


@router.get("/{order_number}")
async def get_order_by_number(order_number: int, token: str | None = Header(default=None)):
    require_manager_or_admin(token)
    conn = get_connection()
    try:
        cursor = conn.cursor(as_dict=True)
        cursor.execute(
            "SELECT order_number, order_date, delivery_date, dp_id, status_id, code, client_id "
            "FROM orders WHERE order_number = %s",
            (order_number,),
        )
        order = cursor.fetchone()
        if not order:
            raise HTTPException(status_code=404, detail="Заказ не найден")
        order["order_date"] = str(order["order_date"])
        order["delivery_date"] = str(order["delivery_date"])
        return order
    finally:
        conn.close()


@router.post("/", status_code=201)
async def create_order(payload: OrderPayload, token: str | None = Header(default=None)):
    require_admin(token)
    sql_order_date = normalize_sql_date(payload.order_date, "Дата заказа")
    sql_delivery_date = normalize_sql_date(payload.delivery_date, "Дата выдачи")

    if sql_delivery_date < sql_order_date:
        raise HTTPException(
            status_code=400,
            detail="Дата выдачи не может быть раньше даты заказа.",
        )

    conn = get_connection()
    try:
        cursor = conn.cursor(as_dict=True)
        cursor.execute(
            "SELECT COUNT(*) AS cnt FROM orders WHERE order_number = %s",
            (payload.order_number,),
        )
        if cursor.fetchone()["cnt"] > 0:
            raise HTTPException(
                status_code=400,
                detail=f"Заказ с артикулом (номером) {payload.order_number} уже существует. Укажите уникальный номер.",
            )

        cursor.execute("SELECT ISNULL(MAX(code), 800) + 1 AS next_code FROM orders")
        next_code = cursor.fetchone()["next_code"]

        # Берем первого клиента (role_id = 3), а если клиентов нет - любого первого пользователя
        cursor.execute("SELECT TOP 1 id FROM users WHERE role_id = 3 ORDER BY id ASC")
        client_row = cursor.fetchone()
        if not client_row:
            cursor.execute("SELECT TOP 1 id FROM users ORDER BY id ASC")
            client_row = cursor.fetchone()
        default_client_id = client_row["id"] if client_row else 1

        cursor.execute(
            "INSERT INTO orders (order_number, order_date, delivery_date, dp_id, client_id, code, status_id) "
            "VALUES (%s, %s, %s, %s, %s, %s, %s)",
            (
                payload.order_number,
                sql_order_date,
                sql_delivery_date,
                payload.dp_id,
                default_client_id,
                next_code,
                payload.status_id,
            ),
        )
        conn.commit()
        return {"message": "Заказ успешно добавлен"}
    except HTTPException:
        conn.rollback()
        raise
    except Exception as exc:
        conn.rollback()
        raise HTTPException(status_code=400, detail=f"Ошибка добавления заказа: {str(exc)}")
    finally:
        conn.close()


@router.put("/{order_number}")
async def update_order(
    order_number: int,
    payload: OrderPayload,
    token: str | None = Header(default=None),
):
    require_admin(token)
    sql_order_date = normalize_sql_date(payload.order_date, "Дата заказа")
    sql_delivery_date = normalize_sql_date(payload.delivery_date, "Дата выдачи")

    if sql_delivery_date < sql_order_date:
        raise HTTPException(
            status_code=400,
            detail="Дата выдачи не может быть раньше даты заказа.",
        )

    conn = get_connection()
    try:
        cursor = conn.cursor(as_dict=True)
        cursor.execute(
            "SELECT order_number FROM orders WHERE order_number = %s",
            (order_number,),
        )
        if not cursor.fetchone():
            raise HTTPException(status_code=404, detail="Заказ не найден")

        cursor.execute(
            "UPDATE orders SET order_date = %s, delivery_date = %s, dp_id = %s, status_id = %s "
            "WHERE order_number = %s",
            (
                sql_order_date,
                sql_delivery_date,
                payload.dp_id,
                payload.status_id,
                order_number,
            ),
        )
        conn.commit()
        return {"message": "Заказ успешно обновлен"}
    except HTTPException:
        conn.rollback()
        raise
    except Exception as exc:
        conn.rollback()
        raise HTTPException(status_code=400, detail=f"Ошибка обновления заказа: {str(exc)}")
    finally:
        conn.close()



@router.delete("/{order_number}")
async def delete_order(order_number: int, token: str | None = Header(default=None)):
    require_admin(token)
    conn = get_connection()
    try:
        cursor = conn.cursor(as_dict=True)
        cursor.execute(
            "SELECT order_number FROM orders WHERE order_number = %s",
            (order_number,),
        )
        if not cursor.fetchone():
            raise HTTPException(status_code=404, detail="Заказ не найден")

        # Сначала удаляем связанные позиции заказа из order_items (соблюдаем ссылочную целостность)
        cursor.execute("DELETE FROM order_items WHERE order_number = %s", (order_number,))
        cursor.execute("DELETE FROM orders WHERE order_number = %s", (order_number,))
        conn.commit()
        return {"message": "Заказ успешно удален"}
    except HTTPException:
        conn.rollback()
        raise
    except Exception as exc:
        conn.rollback()
        raise HTTPException(status_code=400, detail=f"Ошибка удаления заказа: {str(exc)}")
    finally:
        conn.close()
