# Deployment Guide (Zero-Cost Free Tier)

## 1. Database — Neon Free PostgreSQL
1. Create a free Neon project and copy the **pooled** PostgreSQL connection string (`postgresql://...?sslmode=require`).
2. Never commit `DATABASE_URL` or expose it to the frontend.

## 2. Backend — Render Free Web Service
1. Connect your GitHub repository to Render (or use `render.yaml`).
2. **Build Command:** `pip install -r requirements.txt && FLASK_APP=run.py flask db upgrade`
3. **Start Command:** `gunicorn run:app --bind 0.0.0.0:$PORT`
4. Set environment variables:
   - `FLASK_ENV=production`
   - `SECRET_KEY` & `JWT_SECRET_KEY` (64-char random strings)
   - `DATABASE_URL` (Neon connection string)
   - `CORS_ORIGINS=https://<your-vercel-domain>.vercel.app`
   - `IMAGE_STORAGE_PROVIDER=cloudinary`
   - `IMAGE_STORAGE_CREDENTIALS=cloudinary://<api_key>:<api_secret>@<cloud_name>`

## 3. Frontend — Vercel Hobby
1. Import the GitHub repository in Vercel and set **Root Directory** to `frontend`.
2. **Build Command:** `npm run build` | **Output Directory:** `dist`.
3. Set `VITE_API_BASE_URL=https://<your-render-service>.onrender.com/api/v1`.
4. `frontend/vercel.json` handles SPA client-side routing fallback.

## Free-Tier Limitations
- Render Free Web Services sleep after 15 minutes of inactivity (cold start ~30–50s).
- Neon Free PostgreSQL scales to zero when idle and is subject to free compute/storage quotas.
- Render's ephemeral local disk is never used for vehicle photos; all uploads go to Cloudinary.
