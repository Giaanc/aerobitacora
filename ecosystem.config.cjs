// PM2 Ecosystem Config — AeroBitacora VPS
// Usage:
//   pm2 start ecosystem.config.cjs       # first time
//   pm2 reload ecosystem.config.cjs --update-env  # after deploy
//   pm2 save                             # persist process list across reboots
//   pm2 startup                          # configure systemd autostart

/** @type {import('pm2').StartOptions[]} */
module.exports = {
  apps: [
    {
      // NestJS API
      name: "aerobitacora-api",
      cwd: "/opt/aerobitacora/apps/api",
      script: "dist/main.js",
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: "256M",
      env: {
        NODE_ENV: "production",
        PORT: 3001
        // Set these in /opt/aerobitacora/apps/api/.env or via VPS environment:
        // DATABASE_URL=postgresql://...
        // JWT_SECRET=<strong-secret>
        // JWT_EXPIRATION=7d
        // CORS_ORIGIN=https://yourdomain.com
      }
    },
    {
      // Next.js Web
      name: "aerobitacora-web",
      cwd: "/opt/aerobitacora/apps/web",
      script: "node_modules/.bin/next",
      args: "start",
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: "512M",
      env: {
        NODE_ENV: "production",
        PORT: 3000
        // Set these in /opt/aerobitacora/apps/web/.env.local or via VPS environment:
        // API_BASE_URL=http://localhost:3001
      }
    }
  ]
};
