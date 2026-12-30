/** validate(fn): fn receives req.body and returns a cleaned body, or throws an ApiError. */
export const validate = (fn) => (req, res, next) => {
  req.body = fn(req.body ?? {});
  next();
};
