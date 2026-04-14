module.exports = {
  apps: [
    {
      name: 'bricks-game',
      cwd: '.',
      script: 'npx',
      args: 'vite preview --port 4176 --host 0.0.0.0 --strictPort',
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
        HOST: '0.0.0.0'
      },
      // Auto-restart settings - aggressive to ensure 24/7 uptime
      autorestart: true,
      max_restarts: 100,
      min_uptime: '5s',
      // Auto-restart every 6 hours to prevent memory leaks & ensure fresh state
      cron_restart: '0 */6 * * *',
      // Restart on failure immediately
      restart_delay: 2000,
      // Logging
      log_file: './logs/app.log',
      out_file: './logs/out.log',
      err_file: './logs/err.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      // Memory management
      max_memory_restart: '500M',
      watch: false,
      kill_timeout: 5000,
      listen_timeout: 8000,
      // Run as daemon - keep alive after terminal closes
      pmx: false,
      automation: false
    }
  ]
};
