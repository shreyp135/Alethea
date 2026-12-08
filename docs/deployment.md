# Deploying the backend on Vercel

## Local development
1. `npm install`
2. Copy the backend section of `docs/sample.env` to `.env`.
3. `npm run dev` (API on http://localhost:8080)

## First deployment
1. In Vercel, **Add New > Project** and import this repository again, as a second project
   next to the frontend.
2. Leave **Root Directory** as the repository root. The frontend project keeps `client`.
3. Vercel detects Express from `src/server.ts`. No build command or `vercel.json` is needed.
4. Add the variables from `docs/sample.env` (all except `PORT`). Reuse your Cloud Run values,
   especially `JWT_SECRET` and `MONGO_URL`.
5. Deploy, then set these three to the new domain and redeploy:
   - `GOOGLE_CALLBACK_URL=https://<backend>.vercel.app/api/auth/google/callback`
   - `GITHUB_CALLBACK_URL=https://<backend>.vercel.app/api/auth/github/callback`
   - `WEBHOOK_URL=https://<backend>.vercel.app/api/pr/webhook`

## Update outside services
- **Google Cloud Console** (OAuth client): add the new Google callback URL. Keep this OAuth
  client; it is still needed for Google sign-in.
- **GitHub OAuth App**: change the authorization callback URL.
- **GitHub repository webhooks**: existing hooks still point at Cloud Run. Edit each one to the
  new payload URL, content type `application/json`, secret = `WEBHOOK_SECRET`.
- **MongoDB Atlas > Network Access**: Vercel has no fixed outbound IP on the free plan, so
  allow `0.0.0.0/0` and use a strong database password.
- Optional: set the Vercel function region close to your database.

## Point the frontend at it
In the frontend project set `NEXT_PUBLIC_BACKEND_URL=https://<backend>.vercel.app/api`
and redeploy.

## Check
- `https://<backend>.vercel.app/api/health` returns `{"status":"ok",...}`
- `https://<backend>.vercel.app/api/health/redis` returns `OK`
- Sign in (email, Google, GitHub), analyze a log, ask the chatbot, open a test pull request.

## Retire Google Cloud
Only after the checks pass: delete the Cloud Run service `alethea-api`, then remove the GitHub
secrets `GCP_SA_KEY`, `GCP_PROJECT_ID`, `DOCKERHUB_USERNAME` and `DOCKERHUB_ACCESS_TOKEN`.
