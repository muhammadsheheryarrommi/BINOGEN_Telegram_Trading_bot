const mongoose = require('mongoose');

const notificationLogSchema = new mongoose.Schema(
  {
    telegramId: { type: String, required: true, index: true },
    eventType: { type: String, required: true, index: true },
    dedupeKey: { type: String, required: true },
    channel: { type: String, enum: ['telegram', 'in_app'], default: 'telegram' },
    payload: { type: mongoose.Schema.Types.Mixed, default: {} },
    sentAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

notificationLogSchema.index({ dedupeKey: 1 }, { unique: true });
notificationLogSchema.index({ telegramId: 1, eventType: 1, createdAt: -1 });

module.exports = mongoose.model('NotificationLog', notificationLogSchema);
