class PartnerApiError extends Error {
  constructor(message, statusCode = 500, code = 'PARTNER_ERROR') {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.name = 'PartnerApiError';
  }
}

module.exports = { PartnerApiError };
