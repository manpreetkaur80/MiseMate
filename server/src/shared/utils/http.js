export class ApiError extends Error {
  constructor(status, message, code = 'ERROR') {
    super(message);
    this.status = status;
    this.code = code;
  }
}
export const badRequest = (m) => new ApiError(400, m, 'VALIDATION_ERROR');
export const notFoundError = (m) => new ApiError(404, m, 'NOT_FOUND');
export const conflict = (m) => new ApiError(409, m, 'CONFLICT');

export const ok = (res, data, message = 'OK', status = 200) =>
  res.status(status).json({ success: true, message, data });
