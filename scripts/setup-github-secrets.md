# GitHub Actions Secrets Setup

Configure these secrets in your GitHub repository:
**Settings → Secrets and variables → Actions → New repository secret**

## Required Secrets

| Secret | Description | Example |
|--------|-------------|---------|
| `VPS_HOST` | VPS IP address or hostname | `45.76.123.456` |
| `VPS_USER` | SSH username | `root` |
| `VPS_SSH_KEY` | Private SSH key (full content) | `-----BEGIN OPENSSH PRIVATE KEY-----...` |
| `VPS_PORT` | SSH port (optional, default 22) | `22` |
| `API_BASE_URL` | API URL for web build | `http://localhost:3001` |

## Generating the SSH Key

```bash
# Generate a dedicated deploy key (on your local machine)
ssh-keygen -t ed25519 -C "aerobitacora-deploy" -f ~/.ssh/aerobitacora_deploy

# Copy the PUBLIC key to the VPS authorized_keys
cat ~/.ssh/aerobitacora_deploy.pub
# → Add this to /root/.ssh/authorized_keys on the VPS

# Copy the PRIVATE key to GitHub Secrets as VPS_SSH_KEY
cat ~/.ssh/aerobitacora_deploy
# → Paste this (entire content including headers) as the VPS_SSH_KEY secret
```

## GitHub Environment

The CD workflow uses the `production` environment. Create it at:
**Settings → Environments → New environment → production**

Optionally add required reviewers for additional protection before deploy.

## Deploy Flow

```
push to main
    ↓
CI passes (ci.yml)
    ↓
CD triggers (cd.yml)
    ↓
SSH to VPS
git pull origin main
pnpm install
pnpm build (shared → api → web)
prisma migrate deploy
pm2 reload --update-env
pm2 save
```
