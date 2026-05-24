const mongoose = require('mongoose');
const logger = require('../utils/logger');

mongoose.set('bufferCommands', false);

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 8000,
      bufferCommands: false,
    });
    logger.info('db', 'MongoDB connected', { host: conn.connection.host });
  } catch (error) {
    logger.error('db', 'MongoDB connection failed', { message: error.message });
    logger.warn('db', 'Running without database — auth/session persistence may be limited');
  }
};

module.exports = connectDB;
