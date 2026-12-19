class ApiResponse {
  constructor(statusCode, data = {}, message = 'Operation successful') {
    this.statusCode = statusCode;
    this.success = statusCode < 400;
    this.message = message;
    this.data = data;
  }

  static send(res, statusCode, data = {}, message = 'Operation successful') {
    return res.status(statusCode).json({
      success: statusCode < 400,
      message,
      data,
    });
  }
}

module.exports = ApiResponse;
