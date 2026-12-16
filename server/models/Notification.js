const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    title: { type: String, trim: true, default: '' },
    message: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ['attendance', 'leave', 'hr', 'system'],
      default: 'system',
    },
    isRead: { type: Boolean, default: false },
    link: { type: String, trim: true, default: '' },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
