# DigitalOcean API token & SSH access (this device only)

## What’s set up

- **API token** is in `.env.do` (gitignored). Use it for `doctl` on this machine.
- **SSH key pair** is in `.do-ssh/` (gitignored): `id_ed25519` (private) and `id_ed25519.pub` (public).
- The **public key** is added to your DigitalOcean account as **"localito-do-access"** (so new droplets can use it).

## Use the token with doctl (this device)

```powershell
# Load token and init doctl (run once per session or add to your profile)
$env:DIGITALOCEAN_ACCESS_TOKEN = (Get-Content .env.do | Where-Object { $_ -match '^DIGITALOCEAN_ACCESS_TOKEN=' }) -replace '^DIGITALOCEAN_ACCESS_TOKEN=',''
doctl auth init --access-token $env:DIGITALOCEAN_ACCESS_TOKEN
```

Or set `DIGITALOCEAN_ACCESS_TOKEN` in your environment from `.env.do` and run:

```powershell
doctl auth init --access-token $env:DIGITALOCEAN_ACCESS_TOKEN
```

## SSH into the existing droplet (localito-marketplace)

The droplet was created **before** this key existed, so it doesn’t have this key yet. You have two options:

### Option A – Add this key via DigitalOcean Recovery Console (recommended)

1. In [DigitalOcean](https://cloud.digitalocean.com/) go to **Droplets** → **localito-marketplace** → **Access**.
2. Click **Launch Recovery Console** (or **Access** → **Launch Droplet Console**).
3. In the console, run (paste the **one line** from `.do-ssh/id_ed25519.pub`):

   ```bash
   mkdir -p ~/.ssh
   echo "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIKQJOFXvXuTnVrc3r6OBGbyiNhVGW9B1niA7EEoUL85l localito-do-access" >> ~/.ssh/authorized_keys
   chmod 700 ~/.ssh
   chmod 600 ~/.ssh/authorized_keys
   ```

4. Close the console. From this machine you can then SSH with:

   ```powershell
   doctl compute ssh localito-marketplace --ssh-key-path .do-ssh/id_ed25519
   ```

   Or, after `doctl auth init`:

   ```powershell
   doctl compute ssh localito-marketplace --ssh-command "pm2 list" --ssh-key-path .do-ssh/id_ed25519
   ```

### Option B – Use a key that’s already on the droplet

If you already have an SSH key that was added when the droplet was created, use that key’s path with `doctl compute ssh` or `ssh` instead of `.do-ssh/id_ed25519`.

## Security

- Never commit `.env.do` or `.do-ssh/` (they are in `.gitignore`).
- Don’t share the token or private key; the token in `.env.do` is for use only on this device.
