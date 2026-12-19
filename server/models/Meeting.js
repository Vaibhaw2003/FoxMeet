const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const meetingParticipantSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
    leftAt: {
      type: Date,
      default: null,
    },
    role: {
      type: String,
      enum: ['host', 'participant'],
      default: 'participant',
    },
  },
  { _id: false }
);

const meetingSchema = new mongoose.Schema(
  {
    meetingId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    host: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    participants: [meetingParticipantSchema],
    removedUsers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    title: {
      type: String,
      required: [true, 'Meeting title is required'],
      trim: true,
      maxlength: 120,
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: 500,
    },
    type: {
      type: String,
      enum: ['instant', 'scheduled'],
      default: 'instant',
    },
    scheduledAt: {
      type: Date,
      default: null,
    },
    passwordHash: {
      type: String,
      default: null,
      select: false,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['scheduled', 'active', 'ended'],
      default: 'active',
    },
    startTime: {
      type: Date,
      default: Date.now,
    },
    endTime: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_, ret) => {
        delete ret.passwordHash;
        ret.meetingCode = ret.meetingId;
        return ret;
      },
    },
  }
);

meetingSchema.methods.setPassword = async function (plainPassword) {
  if (!plainPassword) {
    this.passwordHash = null;
    return;
  }
  const salt = await bcrypt.genSalt(10);
  this.passwordHash = await bcrypt.hash(plainPassword, salt);
};

meetingSchema.methods.verifyPassword = async function (plainPassword) {
  if (!this.passwordHash) return true;
  if (!plainPassword) return false;
  return bcrypt.compare(plainPassword, this.passwordHash);
};

module.exports = mongoose.model('Meeting', meetingSchema);
