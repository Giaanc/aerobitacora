#!/usr/bin/env bash
# VPS Initial Setup Script — AeroBitacora
# Run once on a fresh Vultr VPS (Ubuntu 22.04 LTS)
# Usage: bash scripts/vps-setup.sh
set -e

echo "═══════════════════════════════════════════"
echo "  AeroBitacora — VPS Setup"
echo "═══════════════════════════════════════════"

# ── 1. System packages ───────────────────────────────────────────────────────
echo ""
echo "→ [1/7] Installing system packages..."
apt-get update -qq
apt-get install -y -qq \
  curl \
  git \
  nginx \
  certbot \
  python3-certbot-nginx \
  ufw \
  postgresql \
  postgresql-contrib

# ── 2. Node.js 20 + pnpm ─────────────────────────────────────────────────────
echo ""
echo "→ [2/7] Installing Node.js 20 + pnpm..."
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt-get install -y nodejs
npm install -g pnpm@10.32.1 pm2

# ── 3. PostgreSQL database ────────────────────────────────────────────────────
echo ""
echo "→ [3/7] Creating PostgreSQL database..."
DB_NAME="aerobitacora"
DB_USER="aerobitacora"
DB_PASS=$(openssl rand -base64 32)

sudo -u postgres psql -c "CREATE USER ${DB_USER} WITH PASSWORD '${DB_PASS}';" 2>/dev/null || true
sudo -u postgres psql -c "CREATE DATABASE ${DB_NAME} OWNER ${DB_USER};" 2>/dev/null || true
sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE ${DB_NAME} TO ${DB_USER};" 2>/dev/null || true

echo ""
echo "  ⚠️  Save these credentials — they won't be shown again:"
echo "  DATABASE_URL=postgresql://${DB_USER}:${DB_PASS}@localhost:5432/${DB_NAME}"
echo ""

# ── 4. Clone repository ───────────────────────────────────────────────────────
echo ""
echo "→ [4/7] Cloning repository..."
mkdir -p /opt/aerobitacora
if [ ! -d "/opt/aerobitacora/.git" ]; then
  git clone https://github.com/Giaanc/aerobitacora.git /opt/aerobitacora
else
  echo "  Repository already cloned, skipping."
fi
cd /opt/aerobitacora

# ── 5. Create .env files ──────────────────────────────────────────────────────
echo ""
echo "→ [5/7] Creating .env files..."
JWT_SECRET=$(openssl rand -base64 48)

# API env
cat > /opt/aerobitacora/apps/api/.env << EOF
NODE_ENV=production
PORT=3001
DATABASE_URL=postgresql://${DB_USER}:${DB_PASS}@localhost:5432/${DB_NAME}
JWT_SECRET=${JWT_SECRET}
JWT_EXPIRATION=7d
CORS_ORIGIN=https://YOUR_DOMAIN_HERE
EOF

# Web env
cat > /opt/aerobitacora/apps/web/.env.local << EOF
API_BASE_URL=http://localhost:3001
EOF

echo "  ⚠️  Edit /opt/aerobitacora/apps/api/.env and set CORS_ORIGIN to your domain"

# ── 6. Install + build ────────────────────────────────────────────────────────
echo ""
echo "→ [6/7] Installing dependencies and building..."
cd /opt/aerobitacora
pnpm install --frozen-lockfile
pnpm --filter @aerobitacora/shared run build
pnpm --filter @aerobitacora/api run build
pnpm --filter @aerobitacora/api exec prisma migrate deploy
pnpm --filter @aerobitacora/web run build

# ── 7. PM2 + nginx + firewall ─────────────────────────────────────────────────
echo ""
echo "→ [7/7] Starting services..."
pm2 start /opt/aerobitacora/ecosystem.config.cjs
pm2 save
pm2 startup systemd -u root --hp /root | tail -1 | bash

# Nginx reverse proxy
cat > /etc/nginx/sites-available/aerobitacora << 'NGINX'
server {
    listen 80;
    server_name YOUR_DOMAIN_HERE;

    # Web app (Next.js)
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    # API (NestJS) — internal only via Next.js BFF
    location /v1/ {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
NGINX

ln -sf /etc/nginx/sites-available/aerobitacora /etc/nginx/sites-enabled/
nginx -t && systemctl reload nginx

# Firewall
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

echo ""
echo "═══════════════════════════════════════════"
echo "  ✅ VPS setup complete!"
echo ""
echo "  Next steps:"
echo "  1. Edit /opt/aerobitacora/apps/api/.env — set CORS_ORIGIN"
echo "  2. Edit /etc/nginx/sites-available/aerobitacora — replace YOUR_DOMAIN_HERE"
echo "  3. Run: certbot --nginx -d yourdomain.com"
echo "  4. Add GitHub Actions secrets (see scripts/setup-github-secrets.md)"
echo "═══════════════════════════════════════════"
