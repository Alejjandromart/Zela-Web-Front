function sendData(res, data, statusCode = 200, headers = {}) {
  res.status(statusCode);
  Object.entries(headers).forEach(([name, value]) => res.set(name, value));
  return res.json({ data });
}

function sendPaginated(res, data, pagination, extra = {}) {
  return res.json({
    data,
    paginacao: pagination,
    ...extra,
  });
}

function sendNoContent(res) {
  return res.status(204).send();
}

function sendError(res, error) {
  const body = {
    erro: {
      codigo: error.code,
      mensagem: error.message,
    },
  };

  if (error.field) body.erro.campo = error.field;
  if (error.headers) {
    Object.entries(error.headers).forEach(([name, value]) => res.set(name, value));
  }

  return res.status(error.statusCode).json(body);
}

module.exports = { sendData, sendError, sendNoContent, sendPaginated };
