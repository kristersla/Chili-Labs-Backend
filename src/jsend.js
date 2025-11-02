export const jsend = {
  success: (data = {}) => ({ status: 'success', data }),
  fail: (data = {}) => ({ status: 'fail', data }),
  error: (message = 'Internal error', code = undefined, data = undefined) => {
    const body = { status: 'error', message };
    if (code !== undefined) body.code = code;
    if (data !== undefined) body.data = data;
    return body;
  }
};
