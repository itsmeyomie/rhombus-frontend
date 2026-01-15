import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    allowedHosts: [
      '50f313082f2e.ngrok-free.app',
      '54e10639396f.ngrok-free.app',
      '77e1a13c7bc4.ngrok-free.app',
      'localhost',
      '127.0.0.1'
    ],
    host: '0.0.0.0', // Listen on all network interfaces to allow ngrok
    port: 4200,
    strictPort: false
  }
});
