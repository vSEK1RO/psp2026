```{sh}
docker compose up # обычный запуск
docker compose up --build -V # поменялся package.json

# зайти в базу
docker exec -it back-postgres-1 psql -U u_psp2026 -d db_psp2026

# список таблиц
\dt+
```
