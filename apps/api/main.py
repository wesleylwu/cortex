from fastapi import FastAPI

app = FastAPI(title="Cortex")


@app.get("/health")
def health():
    return {"status": "ok"}
