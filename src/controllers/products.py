import os
import random
import string
import uuid
from io import BytesIO

from fastapi import APIRouter, File, Form, Header, HTTPException, UploadFile
from PIL import Image

from database import get_connection
from src.controllers.auth import checkToken

router = APIRouter(prefix="/products", tags=["Products"])

IMAGES_DIR = "src/static/Images"
os.makedirs(IMAGES_DIR, exist_ok=True)


def require_admin(token: str | None) -> None:
    if not token:
        raise HTTPException(status_code=401, detail="Требуется авторизация")
    role = checkToken(token)
    if role != 1:
        raise HTTPException(
            status_code=403,
            detail="Доступ запрещен. Действие доступно только администратору.",
        )


def save_resized_image(upload_file: UploadFile) -> str:
    try:
        contents = upload_file.file.read()
        img = Image.open(BytesIO(contents))
        if img.mode in ("RGBA", "P"):
            img = img.convert("RGB")
        # Ограничение размера фото по ТЗ: 300x200 пикселей
        img.thumbnail((300, 200), Image.Resampling.LANCZOS)
        filename = f"{uuid.uuid4().hex[:12]}.png"
        filepath = os.path.join(IMAGES_DIR, filename)
        img.save(filepath, format="PNG", optimize=True)
        return filename
    except Exception:
        raise HTTPException(
            status_code=400,
            detail="Не удалось обработать изображение. Загрузите корректный файл PNG или JPG.",
        )


def remove_old_image(filename: str | None) -> None:
    if not filename:
        return
    # На случай несовпадения расширения .jpg/.png в исходных данных проверяем оба
    base_name = os.path.splitext(filename)[0]
    for candidate in (filename, f"{base_name}.png", f"{base_name}.jpg"):
        path = os.path.join(IMAGES_DIR, candidate)
        if os.path.isfile(path):
            try:
                os.remove(path)
            except OSError:
                pass


def generate_article(cursor) -> str:
    while True:
        letters = string.ascii_uppercase
        digits = string.digits
        art = (
            random.choice(letters)
            + "".join(random.choices(digits, k=3))
            + random.choice(letters)
            + random.choice(digits)
        )
        cursor.execute("SELECT COUNT(*) AS cnt FROM products WHERE article = %s", (art,))
        if cursor.fetchone()["cnt"] == 0:
            return art


@router.get("/")
async def get_products():
    conn = get_connection()
    try:
        cursor = conn.cursor(as_dict=True)
        query = (
            "SELECT p.*, "
            "ISNULL(category.name, 'Без категории') AS category, "
            "ISNULL(producer.name, 'Не указан') AS producer, "
            "ISNULL(supplier.name, 'Не указан') AS supplier, "
            "ISNULL(units.value, 'шт') AS unit "
            "FROM products p "
            "LEFT JOIN units ON units.id = p.unit_id "
            "LEFT JOIN supplier ON supplier.id = p.supplier_id "
            "LEFT JOIN producer ON producer.id = p.producer_id "
            "LEFT JOIN category ON category.id = p.category_id"
        )
        cursor.execute(query)
        rows = cursor.fetchall()

        for idx, row in enumerate(rows, start=1):
            if "id" not in row:
                row["id"] = row.get("product_id") or row.get("article") or idx
        return rows
    finally:
        conn.close()



@router.get("/dictionaries")
async def get_dictionaries():
    conn = get_connection()
    try:
        cursor = conn.cursor(as_dict=True)
        cursor.execute("SELECT id, name FROM category ORDER BY name")
        categories = cursor.fetchall()

        cursor.execute("SELECT id, name FROM producer ORDER BY name")
        producers = cursor.fetchall()

        cursor.execute("SELECT id, name FROM supplier ORDER BY name")
        suppliers = cursor.fetchall()

        cursor.execute("SELECT id, value AS name FROM units ORDER BY id")
        units = cursor.fetchall()

        return {
            "categories": categories,
            "producers": producers,
            "suppliers": suppliers,
            "units": units,
        }
    finally:
        conn.close()


@router.get("/{product_id}")
async def get_product_by_id(product_id: int):
    conn = get_connection()
    try:
        cursor = conn.cursor(as_dict=True)
        query = (
            "SELECT p.id, p.article, p.image, p.name, "
            "p.category_id, ISNULL(category.name, 'Без категории') AS category, p.description, "
            "p.producer_id, ISNULL(producer.name, 'Не указан') AS producer, "
            "p.supplier_id, ISNULL(supplier.name, 'Не указан') AS supplier, "
            "p.price, p.unit_id, ISNULL(units.value, 'шт') AS unit, p.amount, p.discount "
            "FROM products p "
            "LEFT JOIN units ON units.id = p.unit_id "
            "LEFT JOIN supplier ON supplier.id = p.supplier_id "
            "LEFT JOIN producer ON producer.id = p.producer_id "
            "LEFT JOIN category ON category.id = p.category_id "
            "ORDER BY p.id ASC"
        )

        cursor.execute(query, (product_id,))
        product = cursor.fetchone()
        if not product:
            raise HTTPException(status_code=404, detail="Товар не найден")
        return product
    finally:
        conn.close()


@router.post("/", status_code=201)
async def create_product(
    name: str = Form(...),
    category_id: int = Form(...),
    description: str = Form(""),
    producer_id: int = Form(...),
    supplier_id: int = Form(...),
    price: float = Form(...),
    unit_id: int = Form(...),
    amount: int = Form(...),
    discount: int = Form(0),
    image: UploadFile | None = File(None),
    token: str | None = Header(default=None),
):
    require_admin(token)

    if price < 0:
        raise HTTPException(status_code=400, detail="Цена товара не может быть отрицательной")
    if amount < 0:
        raise HTTPException(status_code=400, detail="Количество на складе не может быть отрицательным")
    if discount < 0 or discount > 100:
        raise HTTPException(status_code=400, detail="Скидка должна быть в диапазоне от 0 до 100%")

    saved_image = save_resized_image(image) if image and image.filename else None

    conn = get_connection()
    try:
        cursor = conn.cursor(as_dict=True)
        article = generate_article(cursor)

        # Проверяем, является ли id автоинкрементным или нужно вычислить MAX(id) + 1
        cursor.execute(
            "SELECT COLUMNPROPERTY(OBJECT_ID('products'), 'id', 'IsIdentity') AS is_id"
        )
        is_identity = cursor.fetchone()["is_id"] == 1

        if is_identity:
            cursor.execute(
                "INSERT INTO products (article, name, unit_id, price, supplier_id, producer_id, category_id, discount, amount, description, image) "
                "VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)",
                (
                    article,
                    name.strip(),
                    unit_id,
                    round(price, 2),
                    supplier_id,
                    producer_id,
                    category_id,
                    discount,
                    amount,
                    description.strip(),
                    saved_image,
                ),
            )
        else:
            cursor.execute("SELECT ISNULL(MAX(id), 0) + 1 AS next_id FROM products")
            next_id = cursor.fetchone()["next_id"]
            cursor.execute(
                "INSERT INTO products (id, article, name, unit_id, price, supplier_id, producer_id, category_id, discount, amount, description, image) "
                "VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)",
                (
                    next_id,
                    article,
                    name.strip(),
                    unit_id,
                    round(price, 2),
                    supplier_id,
                    producer_id,
                    category_id,
                    discount,
                    amount,
                    description.strip(),
                    saved_image,
                ),
            )

        conn.commit()
        return {"message": "Товар успешно добавлен"}
    except Exception as exc:
        conn.rollback()
        if saved_image:
            remove_old_image(saved_image)
        raise HTTPException(status_code=400, detail=f"Ошибка сохранения товара: {str(exc)}")
    finally:
        conn.close()


@router.put("/{product_id}")
async def update_product(
    product_id: int,
    name: str = Form(...),
    category_id: int = Form(...),
    description: str = Form(""),
    producer_id: int = Form(...),
    supplier_id: int = Form(...),
    price: float = Form(...),
    unit_id: int = Form(...),
    amount: int = Form(...),
    discount: int = Form(0),
    image: UploadFile | None = File(None),
    token: str | None = Header(default=None),
):
    require_admin(token)

    if price < 0:
        raise HTTPException(status_code=400, detail="Цена товара не может быть отрицательной")
    if amount < 0:
        raise HTTPException(status_code=400, detail="Количество на складе не может быть отрицательным")
    if discount < 0 or discount > 100:
        raise HTTPException(status_code=400, detail="Скидка должна быть в диапазоне от 0 до 100%")

    conn = get_connection()
    try:
        cursor = conn.cursor(as_dict=True)
        cursor.execute("SELECT id, image FROM products WHERE id = %s", (product_id,))
        existing = cursor.fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Товар не найден")

        old_image = existing["image"]
        new_image = old_image

        if image and image.filename:
            new_image = save_resized_image(image)

        cursor.execute(
            "UPDATE products SET "
            "name = %s, category_id = %s, description = %s, producer_id = %s, "
            "supplier_id = %s, price = %s, unit_id = %s, amount = %s, discount = %s, image = %s "
            "WHERE id = %s",
            (
                name.strip(),
                category_id,
                description.strip(),
                producer_id,
                supplier_id,
                round(price, 2),
                unit_id,
                amount,
                discount,
                new_image,
                product_id,
            ),
        )
        conn.commit()
        if image and image.filename and old_image and old_image != new_image:
            remove_old_image(old_image)
        return {"message": "Товар успешно обновлен"}
    except HTTPException:
        conn.rollback()
        raise
    except Exception as exc:
        conn.rollback()
        raise HTTPException(status_code=400, detail=f"Ошибка обновления товара: {str(exc)}")
    finally:
        conn.close()


@router.delete("/{product_id}")
async def delete_product(
    product_id: int,
    token: str | None = Header(default=None),
):
    require_admin(token)

    conn = get_connection()
    try:
        cursor = conn.cursor(as_dict=True)
        cursor.execute("SELECT id, article, image FROM products WHERE id = %s", (product_id,))
        product = cursor.fetchone()
        if not product:
            raise HTTPException(status_code=404, detail="Товар не найден")

        # Проверка по ТЗ: товар, который присутствует в заказе, удалить нельзя
        cursor.execute(
            "SELECT COUNT(*) AS cnt FROM order_items WHERE LTRIM(RTRIM(article)) = LTRIM(RTRIM(%s))",
            (product["article"],),
        )
        in_orders = cursor.fetchone()["cnt"]
        if in_orders > 0:
            raise HTTPException(
                status_code=400,
                detail="Удаление невозможно: данный товар присутствует в одном или нескольких заказах. Сначала удалите позиции с этим товаром из заказов.",
            )

        cursor.execute("DELETE FROM products WHERE id = %s", (product_id,))
        conn.commit()
        remove_old_image(product["image"])
        return {"message": "Товар успешно удален"}
    except HTTPException:
        conn.rollback()
        raise
    except Exception as exc:
        conn.rollback()
        raise HTTPException(status_code=400, detail=f"Ошибка удаления товара: {str(exc)}")
    finally:
        conn.close()
