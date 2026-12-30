export function errorHandler(err, req, res, next) {
  let status = err.status || 500;
  let code = err.code && typeof err.code === 'string' ? err.code : 'SERVER_ERROR';
  let message = err.message;
  if (err.name === 'ValidationError' || err.name === 'CastError') {
    status = 400; code = 'VALIDATION_ERROR';
  } else if (err.code === 11000) {
    status = 409; code = 'DUPLICATE';
    message = `That ${Object.keys(err.keyValue || {}).join(', ') || 'record'} already exists`;
  }
  if (status >= 500) { console.error(err); message = 'Something went wrong'; }
  res.status(status).json({ success: false, message, error: { code } });
}
