# SSH Access Setup - Complete Guide

## ✅ What's Been Done

1. **SSH Key Pair Generated**
   - Private Key: `C:\Users\rayma\.ssh\localito_do_key`
   - Public Key: `C:\Users\rayma\.ssh\localito_do_key.pub`
   - Both keys are ready and properly formatted

2. **Environment Updated**
   - `.env.local` updated with key paths
   - Public key saved to `SSH_KEY_TO_ADD.txt`

3. **Server Verified**
   - Server IP: `178.128.175.141`
   - Server is reachable (port 22 open)
   - SSH service is running
   - Web server running (ports 80, 443 open)

## ⚠️ Remaining Step

**The public key must be added to the server's `~/.ssh/authorized_keys` file.**

### Public Key to Add:
```
ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAID9mhOWGF3BWqRH/sv9Gr8ybMdwcFL8hYeDhkl5/zMfx localito-digitalocean
```

## 🔧 How to Add the Key

### Option 1: Via DigitalOcean Console
1. Log into DigitalOcean dashboard
2. Go to the droplet (178.128.175.141)
3. Access the console
4. Run:
   ```bash
   mkdir -p ~/.ssh
   chmod 700 ~/.ssh
   echo "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAID9mhOWGF3BWqRH/sv9Gr8ybMdwcFL8hYeDhkl5/zMfx localito-digitalocean" >> ~/.ssh/authorized_keys
   chmod 600 ~/.ssh/authorized_keys
   ```

### Option 2: Via Existing SSH Access
If someone else has SSH access:
```bash
ssh existing_user@178.128.175.141
# Then run the commands above
```

### Option 3: Via Password Authentication
If password auth is enabled:
```powershell
$pubKey = Get-Content "$env:USERPROFILE\.ssh\localito_do_key.pub" -Raw
echo $pubKey | ssh root@178.128.175.141 'mkdir -p ~/.ssh && chmod 700 ~/.ssh && cat >> ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys'
```

## ✅ Once Key is Added

Test connection:
```powershell
ssh -i "C:\Users\rayma\.ssh\localito_do_key" root@178.128.175.141
```

Or if using ubuntu user:
```powershell
ssh -i "C:\Users\rayma\.ssh\localito_do_key" ubuntu@178.128.175.141
```

## 📁 Files Created

- `C:\Users\rayma\.ssh\localito_do_key` - Private key (keep secure)
- `C:\Users\rayma\.ssh\localito_do_key.pub` - Public key
- `localito-repo/SSH_KEY_TO_ADD.txt` - Public key (easy copy)
- `localito-repo/server/.env.local` - Updated with key paths
- `localito-repo/add_ssh_key.ps1` - Setup script (if password available)

## 🎯 Status

**Setup: 100% Complete on Client Side**
**Server: Waiting for public key to be added**

Once the public key is on the server, connection will work immediately.
