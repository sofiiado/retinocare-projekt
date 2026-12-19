# RetinoCare

Aplikacja do prowadzenia leczenia trądziku izotretynoiną. Pacjent zapisuje dawki, objawy, wyniki badań
i zdjęcia skóry, a lekarz widzi postępy swoich pacjentów i dostaje alerty, gdy coś jest nie tak.
Jest też administrator, który zarządza kontami.

W aplikacji jest pomocnik Lumi, który podpowiada pacjentowi, co zrobić danego dnia. Działa na prostych
regułach i danych z aplikacji, bez zewnętrznej AI.

Wersja online: https://retinocare-dsw.denmarkeast.cloudapp.azure.com

![Pulpit pacjenta](docs/screenshots/pacjent-pulpit.jpg)

## Funkcje

- pacjent: dziennik leku i objawów, wyniki badań z wykresami, zdjęcia skóry, ankieta nastroju,
  program zapobiegania ciąży, wiadomości do lekarza, raport z leczenia
- lekarz: lista pacjentów, alerty, plan leczenia, wizyty kontrolne, zastępstwo na czas urlopu
- administrator: konta użytkowników, statystyki, log audytowy
- przypomnienia e-mail, logowanie przez Google, logowanie dwuetapowe
- tryb ciemny, język polski, angielski i ukraiński, wersja na telefon (PWA)

## Technologie

- backend: Python 3.12, FastAPI, SQLAlchemy, Alembic
- frontend: React 19, Vite, Bootstrap 5, Chart.js
- baza danych: PostgreSQL 16
- Docker Compose, nginx, Caddy (HTTPS)
- serwer: maszyna wirtualna w Azure

## Uruchomienie

Potrzebny jest Docker Desktop.

```
cp .env.example .env
docker compose up -d --build
docker compose exec backend python -m app.seed
docker compose exec backend python -m app.demo_data
```

W pliku `.env` trzeba wpisać własne hasła i `SECRET_KEY`. Aplikacja działa pod adresem http://localhost,
a maile wysyłane lokalnie można zobaczyć w Mailpit: http://localhost:8025.

Konta demo:

| Rola | E-mail | Hasło |
|---|---|---|
| lekarz | lekarz@retinocare.pl | Lekarz12345 |
| pacjent | pacjent@retinocare.pl | Pacjent12345 |
| pacjenci z historią | maria.demo@retinocare.pl, piotr.demo@retinocare.pl, katarzyna.demo@retinocare.pl | Demo12345 |
| administrator | admin@retinocare.pl | `ADMIN_PASSWORD` z `.env` |

## Wdrożenie

Na serwerze w `.env` trzeba dodatkowo ustawić `DOMAIN` i
`COMPOSE_FILE=docker-compose.yml:docker-compose.prod.yml`. Wtedy uruchamia się też Caddy, który sam
pobiera certyfikat HTTPS. Żeby wychodziły maile, trzeba uzupełnić ustawienia `SMTP_*`.

## Testy

```
cd backend
python -m pytest -q
```
