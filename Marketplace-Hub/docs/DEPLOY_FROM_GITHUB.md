# Deploy from GitHub to production (DigitalOcean)

You do **not** use Render. There is no Render config in this repo. Production runs on a **DigitalOcean droplet** (`localito-marketplace`), with the backend under PM2 and (typically) a frontend build served from the same droplet or a separate path.

Your previous developer likely deployed by pushing to GitHub, then SSH’ing into the droplet and pulling + building + restarting. Below is how to do that via the terminal.

---

## Current setup (verified Mar 2026)

| Location | Repo | Branch |
|----------|------|--------|
| **Your local** | `localito-repo` → `origin` = LocaLeeto/localito (monorepo) | `main` |
| **Prod backend** | `/root/Localito-Backend` (standalone dir, deploy via SCP) | `main` |
| **Prod frontend** | `/root/Localito-Web` | `main` |

**Source of truth:** LocaLeeto/localito. ITDevS919 repos are no longer used.

**Deploy from LocaLeeto/localito to production:**

1. **Push** your changes: `git push origin main`
2. **Run deploy script** (from repo root):

   ```powershell
   .\scripts\deploy-to-production.ps1
   ```

   Options: `--backend-only` (default), `--frontend-only`, `--all`

   Requires SSH key at `$env:USERPROFILE\.ssh\localito_do_key` (see `docs/DIGITALOCEAN_ACCESS.md`).

3. **Verify:** https://api.localito.com/api/health

---

## 1. One-time: point production at the right repo

The live server may currently use a **different** GitHub repo (e.g. `ITDevS919/Localito-Backend`). To deploy **this** repo (`LocaLeeto/localito` or your fork) in future:

- **Option A – Switch the server to this repo**  
  SSH in (see below) and change the clone/remote to this repo, then use the deploy steps in section 2.

- **Option B – Keep the other repo**  
  Then “deploy from GitHub” means: push to **that** repo, then SSH in and run the same pull/build/restart steps there.

Decide which repo is the source of truth and make sure the droplet’s app directory is a clone of that repo.

---

## 2. Deploy from GitHub via terminal (every time you release)

### On your own machine (PowerShell)

1. **Push your changes to GitHub** (e.g. to `main`):

   ```powershell
   cd C:\Users\rayma\Desktop\Localito\localito-repo
   git status
   git add .
   git commit -m "Your release message"
   git push origin main
   ```

2. **SSH into the DigitalOcean droplet** and run the deploy commands there (see “On the server” below).

   To open an SSH session:

   ```powershell
   cd C:\Users\rayma\Desktop\Localito\localito-repo
   doctl compute ssh localito-marketplace --ssh-key-path ".do-ssh/id_ed25519"
   ```

   If `doctl` isn’t authenticated:

   ```powershell
   $env:DIGITALOCEAN_ACCESS_TOKEN = (Get-Content .env.do | Where-Object { $_ -match '^DIGITALOCEAN_ACCESS_TOKEN=' }) -replace '^DIGITALOCEAN_ACCESS_TOKEN=',''
   doctl auth init --access-token $env:DIGITALOCEAN_ACCESS_TOKEN
   ```

   (See `docs/DIGITALOCEAN_ACCESS.md` for SSH key setup if needed.)

### On the server (inside the SSH session)

Path and process names may differ. Common layout:

- Backend: e.g. `/root/Localito-Backend` or `/root/localito-repo/server`
- Frontend: e.g. `/root/localito-frontend` or inside the same repo as `client`

**Backend (Node/PM2):**

```bash
cd /root/Localito-Backend
source /root/.nvm/nvm.sh

# Pull from origin (ITDevS919) or localito (LocaLeeto monorepo)
git fetch origin
git pull origin main
# OR: git fetch localito && git merge localito/main   # if using LocaLeeto as source

# Install deps (if package.json changed)
npm ci

# Production runs `tsx watch` (no separate build). Restart to pick up changes:
pm2 restart backend
pm2 save
```

**Frontend (React / Vite):**

```bash
cd /root/Localito-Web
source /root/.nvm/nvm.sh

git fetch origin
git pull origin main
# OR: git fetch localito && git merge localito/main   # if using LocaLeeto

npm ci
# Production runs Vite dev server. Restart to pick up changes:
pm2 restart frontend
pm2 save
```

**Database migrations (only when you have new migrations):**

```bash
cd /root/Localito-Backend   # or your server backend path
npm run migrate
# Or: node scripts/run-migrations.js   # use your project’s exact command
```

---

## 3. One-line deploy from your machine (optional)

You can run the server steps without leaving your machine by sending one SSH command. Adjust paths and branch name to match your server.

**Backend only:**

```powershell
doctl compute ssh localito-marketplace --ssh-key-path ".do-ssh/id_ed25519" --ssh-command "cd /root/Localito-Backend && source /root/.nvm/nvm.sh && git pull origin main && npm ci && npm run build && pm2 restart backend && pm2 save"
```

If the server uses **this** repo (e.g. `/root/localito-repo`):

```powershell
doctl compute ssh localito-marketplace --ssh-key-path ".do-ssh/id_ed25519" --ssh-command "cd /root/localito-repo/server && source /root/.nvm/nvm.sh && git pull origin main && npm ci && npm run build && pm2 restart backend && pm2 save"
```

---

## 4. Checklist before you deploy

- [ ] Changes committed and pushed to the branch you deploy from (e.g. `main`).
- [ ] You know which repo and which directory on the droplet are used for backend and frontend.
- [ ] `.env` (or production env) on the server is not overwritten by the deploy (don’t run `cp .env.example .env` over the live one).
- [ ] If you added DB migrations, you’ll run the migration command once after deploy (see above).

---

## 5. If something breaks after deploy

- **Revert on the server:**  
  `git log -1` to see the current commit, then `git checkout <previous-commit-hash>` (or `git pull` a reverted commit from GitHub), then rebuild and `pm2 restart backend`.
- **Logs:**  
  `pm2 logs backend` (or `pm2 logs`) to see errors.
- **Restart only:**  
  `pm2 restart backend` (or `pm2 restart all`).

---

**Summary:** You do **not** use Render. Deploy by (1) pushing to GitHub, (2) SSH’ing into the DigitalOcean droplet, (3) pulling the same repo on the server, (4) installing deps, building, and restarting PM2 (and any frontend serve step). Use the same flow from the terminal every time you want to release.
