# Running Localito Locally

## Prerequisites

1. **PostgreSQL Database** - Make sure PostgreSQL is running
   - Default connection: `localhost:5432`
   - Database name: `localito_DB` (or set `DB_NAME` in `.env`)
   - User: `postgres` (or set `DB_USER` in `.env`)
   - Password: `postgres` (or set `DB_PASSWORD` in `.env`)

2. **Node.js** - Version 18+ recommended

3. **Environment Variables** (optional - defaults are provided)
   - Create `.env` file in `server/` directory if needed
   - See `server/src/db/connection.ts` for default values

## Running the Servers

### Option 1: Run in Separate Terminals (Recommended)

**Terminal 1 - Backend Server:**
```bash
cd localito-repo/server
npm install  # If not already done
npm run dev
```

**Terminal 2 - Frontend Client:**
```bash
cd localito-repo/client
npm install  # If not already done
npm run dev
```

### Option 2: Run in Background (Current Setup)

The servers should already be running in the background. Check:

- **Backend:** http://localhost:5000/api/health
- **Frontend:** http://localhost:5173/

## Verify Servers Are Running

1. **Check Backend Health:**
   ```bash
   curl http://localhost:5000/api/health
   ```
   Or open in browser: http://localhost:5000/api/health

2. **Check Frontend:**
   Open in browser: http://localhost:5173/

## Common Issues

### Database Connection Error
- Ensure PostgreSQL is running
- Check database credentials in `.env` or defaults in `server/src/db/connection.ts`
- Database must exist (create it if needed: `CREATE DATABASE localito_DB;`)

### Port Already in Use
- Backend uses port 5000
- Frontend uses port 5173
- Change ports in:
  - Backend: `server/src/server.ts` (PORT env var)
  - Frontend: `client/vite.config.ts` (server.port)

### Missing Dependencies
```bash
cd localito-repo/server && npm install
cd localito-repo/client && npm install
```

## URLs

- **Frontend:** http://localhost:5173/
- **Backend API:** http://localhost:5000/api
- **Health Check:** http://localhost:5000/api/health

## Next Steps

1. Open http://localhost:5173/ in your browser
2. Test the application functionality
3. Check browser console and terminal for any errors
