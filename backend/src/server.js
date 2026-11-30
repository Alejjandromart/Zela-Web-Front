require('dotenv').config();

const { app } = require('./app');

const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 3000);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT deve ser um número inteiro entre 1 e 65535.');
}

const server = app.listen(port, host, () => {
  console.log(`Zela backend ouvindo em http://${host}:${port}`);
});

function shutdown(signal) {
  console.log(`Recebido ${signal}; encerrando o servidor.`);
  server.close(error => {
    if (error) {
      console.error(error);
      process.exitCode = 1;
    }
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
