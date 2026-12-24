import pymssql

def get_connection():
    return pymssql.connect(
        server="127.0.0.1",
        port=1433,
        user="test",
        password="12345",
        database="shoeStore2",
        charset="UTF-8",
    )
