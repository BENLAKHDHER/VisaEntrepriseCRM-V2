# VisaEnterpriseCRM V2 (visa_crm_v2)

CRM metier concue pour les agences de visa et d'accompagnement consulaire (FastAPI, SQLAlchemy Async, PostgreSQL 16, Redis 7, Alembic, React + TypeScript + Vite).

## 1. Environnement virtuel Python (.venv)

cd H:\ProjectClaude\visa_crm_v2
python -m venv .venv
.\venv\Scripts\Activate.ps1
pip install -e .\backend
uv pip install -e .\backend
deactivate

Note : utilisez .\.venv\Scripts\Activate.ps1 avec un point avant venv.

## 2. Demarrage avec Docker Compose

cd H:\ProjectClaude\visa_crm_v2
if (-not (Test-Path ".env")) { Copy-Item ".env.example" ".env" }
docker compose up -d --build
docker compose ps
docker compose restart backend
Start-Sleep -Seconds 3
docker compose logs -f backend
docker compose logs --tail=50 backend
docker compose down
docker compose down -v

URLs :
- Frontend : http://localhost:5173
- Backend API & Swagger : http://localhost:8000/api/v1 et http://localhost:8000/docs
- Healthcheck : http://localhost:8000/api/v1/health

## 3. Migrations Alembic

docker compose exec -T backend alembic upgrade head
docker compose exec -T backend alembic current
docker compose exec -T backend alembic revision --autogenerate -m "description_changement"

## 4. Execution locale hors Docker

cd H:\ProjectClaude\visa_crm_v2\backend
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload

cd H:\ProjectClaude\visa_crm_v2\frontend
npm install
npm run dev
npm run typecheck
npm run build

## 5. Verification, Nettoyage & Git

docker compose exec -T backend pytest
docker compose exec -T frontend npm run typecheck

cd H:\ProjectClaude\visa_crm_v2
Remove-Item -Force -ErrorAction SilentlyContinue "audit_fullstack.ps1"
Get-ChildItem -Recurse -Filter "*.bak" -ErrorAction SilentlyContinue | Remove-Item -Force

git status -s
git init -b main
git add .
git commit -m "feat: visa crm v2 with payments, responsive header, and auto-translating i18n"
git remote add origin [https://github.com/VOTRE_COMPTE/visa_crm_v2.git](https://github.com/VOTRE_COMPTE/visa_crm_v2.git)
git push -u origin main
