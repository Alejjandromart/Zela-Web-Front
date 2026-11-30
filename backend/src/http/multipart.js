const Busboy = require('busboy');
const { HttpError } = require('./errors');

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

function tooLargeError() {
  return new HttpError(413, 'CONTEUDO_MUITO_GRANDE', 'O conteúdo enviado excede o limite permitido.');
}

function unsupportedImageError() {
  return new HttpError(415, 'TIPO_DE_MIDIA_NAO_SUPORTADO', 'A imagem deve ser JPEG ou PNG.');
}

function detectImageType(buffer) {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  if (buffer.length >= 8 && Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).equals(buffer.subarray(0, 8))) {
    return 'image/png';
  }
  return null;
}

function parseMultipartRequest(req) {
  return new Promise((resolve, reject) => {
    let parser;
    try {
      parser = Busboy({
        headers: req.headers,
        limits: { fileSize: MAX_IMAGE_BYTES, files: 1, fields: 20 },
      });
    } catch {
      reject(new HttpError(400, 'CORPO_INVALIDO', 'O corpo da requisição é inválido.'));
      return;
    }

    const fields = {};
    let image = null;
    let fileError = null;

    parser.on('field', (name, value) => {
      fields[name] = value;
    });
    parser.on('file', (name, stream, info) => {
      if (name !== 'imagem') {
        fileError = new HttpError(422, 'CAMPO_NAO_SUPORTADO', 'O campo de arquivo informado não é suportado.', { field: name });
      }
      const chunks = [];
      let total = 0;
      stream.on('data', chunk => {
        total += chunk.length;
        chunks.push(chunk);
      });
      stream.on('limit', () => {
        fileError = tooLargeError();
      });
      stream.on('end', () => {
        if (!fileError && name === 'imagem' && info.filename) {
          image = { buffer: Buffer.concat(chunks, total), tipo_midia: info.mimeType };
        }
      });
    });
    parser.on('filesLimit', () => {
      fileError = new HttpError(422, 'CAMPO_INVALIDO', 'Somente uma imagem pode ser enviada.', { field: 'imagem' });
    });
    parser.on('fieldsLimit', () => {
      fileError = new HttpError(422, 'CORPO_INVALIDO', 'O corpo da requisição é inválido.');
    });
    parser.on('error', () => {
      reject(new HttpError(400, 'CORPO_INVALIDO', 'O corpo da requisição é inválido.'));
    });
    parser.on('finish', () => {
      if (fileError) {
        reject(fileError);
        return;
      }
      if (image) {
        const actualType = detectImageType(image.buffer);
        if (!actualType) {
          reject(unsupportedImageError());
          return;
        }
        image.tipo_midia = actualType;
      }
      resolve({ fields, image });
    });

    req.pipe(parser);
  });
}

module.exports = { MAX_IMAGE_BYTES, detectImageType, parseMultipartRequest };
