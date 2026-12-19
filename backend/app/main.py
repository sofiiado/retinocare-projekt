from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.routers import (alerts, auth, catalog, checks, entries, intakes, invites, lumi, messages, photos, treatments,
                         privacy, stats, substitutions, two_factor, users, visits)

app = FastAPI(title="RetinoCare API")
app.include_router(auth.router)
app.include_router(two_factor.router)
app.include_router(treatments.router)
app.include_router(users.router)
app.include_router(alerts.router)
app.include_router(photos.router)
app.include_router(catalog.router)
app.include_router(entries.router)
app.include_router(checks.router)
app.include_router(messages.router)
app.include_router(invites.router)
app.include_router(intakes.router)
app.include_router(visits.router)
app.include_router(privacy.router)
app.include_router(stats.router)
app.include_router(substitutions.router)
app.include_router(lumi.router)


@app.exception_handler(RequestValidationError)
async def validation_error(request: Request, exc: RequestValidationError):
    errors = exc.errors()
    first = errors[0] if errors else {}
    message = str(first.get("msg", "Nieprawidłowe dane")).removeprefix("Value error, ")
    return JSONResponse(status_code=422, content={"detail": message, "errors": jsonable(errors)})


def jsonable(errors: list[dict]) -> list[dict]:
    return [{k: v for k, v in e.items() if k in ("loc", "msg", "type")} for e in errors]


@app.get("/api/health")
def health():
    return {"status": "ok"}
