from datetime import datetime, timedelta, timezone
import jwt
from fastapi import APIRouter, HTTPException
from passlib.context import CryptContext
from pydantic import BaseModel
from database import get_connection

SECRET_KEY = "random-string"
ALGORITHM = "HS256"

class LoginRequest(BaseModel):
    login: str
    password: str

class LoginResponse(BaseModel):
    id: int
    surname: str
    name: str
    patronymic: str | None = None
    role: int
    token: str

router = APIRouter(prefix="/auth", tags=["auth"])
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

@router.post("/")
async def login_user(credentials: LoginRequest):
    return check_user(credentials)

def createToken(login: str) -> str:
    expired = datetime.now(timezone.utc) + timedelta(minutes=60)
    body = {"sub": login, "exp": expired}
    return jwt.encode(body, SECRET_KEY, algorithm=ALGORITHM)

def check_user(body: LoginRequest):
    conn = get_connection()
    try:
        cursor = conn.cursor(as_dict=True)
        cursor.execute(
            "SELECT id, login, pass, surname, name, patronymic, role_id FROM users WHERE login = %s",
            (body.login,),
        )
        user = cursor.fetchone()
    finally:
        conn.close()

    if not user or not pwd_context.verify(body.password, user["pass"]):
        raise HTTPException(status_code=401, detail="Неправильный логин или пароль")

    return LoginResponse(
        id=user["id"],
        surname=user["surname"],
        name=user["name"],
        patronymic=user["patronymic"],
        role=user["role_id"],
        token=createToken(user["login"]),
    )

def checkToken(token: str) -> int:
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        login = payload.get("sub")
        if login is None:
            raise HTTPException(status_code=401, detail="Невалидный токен")
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Невалидный или просроченный токен")

    conn = get_connection()
    try:
        cursor = conn.cursor(as_dict=True)
        cursor.execute(
            "SELECT role_id FROM users WHERE login = %s",
            (login,),
        )
        user = cursor.fetchone()
        if user is None:
            raise HTTPException(status_code=401, detail="Невалидный токен")
        return user["role_id"]
    finally:
        conn.close()
