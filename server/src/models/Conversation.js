import mongoose from "mongoose";

const lastMessageSchema = new mongoose.Schema({
  messageId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Message",
    required: true
  },
  senderId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  },
  text: {
    type: String,
    required: true,
    maxlength: 4000
  },
  status: {
    type: String,
    enum: ["sent", "delivered", "read"],
    default: "sent",
    required: true
  },
  createdAt: {
    type: Date,
    required: true
  }
}, { _id: false });

const conversationSchema = new mongoose.Schema({
  participantKey: {
    type: String,
    required: true,
    unique: true
  },
  participants: {
    type: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    }],
    validate: {
      validator: (participants) => participants.length === 2,
      message: "A private conversation must have exactly two participants"
    }
  },
  unreadCounts: {
    type: Map,
    of: { type: Number, min: 0 },
    default: () => new Map()
  },
  lastMessage: {
    type: lastMessageSchema,
    default: null
  }
}, { timestamps: true });

conversationSchema.index({ participants: 1, "lastMessage.createdAt": -1, updatedAt: -1 });

export const Conversation = mongoose.model("Conversation", conversationSchema);
