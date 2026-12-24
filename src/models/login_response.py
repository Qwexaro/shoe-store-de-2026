from pydantic import BaseModel


class LoginResponse(BaseModel):
    id: int
    surname: str
    name: str
    patronymic: str | None = None
    role: int
    token: str