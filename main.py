import logging
import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from src.controllers.products import router as products_router
from src.controllers.auth import router as auth_router
from src.controllers.orders import router as orders_router

logger = logging.getLogger(__name__)

app = FastAPI(
    title="File Processing API",
    description="API для онлайн-магазина",
    version="1.0.0",
)

app.mount("/api/images", StaticFiles(directory="src/static/Images"), name="images")


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(products_router, prefix="/api")
app.include_router(auth_router, prefix="/api")
app.include_router(orders_router, prefix="/api")


if __name__ == "__main__":
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
