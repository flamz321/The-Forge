/** @type {import('pm2').StartOptions[]} */
module.exports = {
  apps: [
    {
      name: "forge-server",
      cwd: "./server",
      script: "dist/index.js",
      instances: 1,
      exec_mode: "fork",
      watch: false,
      max_memory_restart: "1G",
      env: { NODE_ENV: "production" },
      error_file: "../logs/server-error.log",
      out_file: "../logs/server-out.log",
      merge_logs: true,
      time: true,
    },
  ],
};
