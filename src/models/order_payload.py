from pydantic import BaseModel


class OrderPayload(BaseModel):
    order_number: int
    status_id: int
    dp_id: int
    order_date: str
    delivery_date: str
