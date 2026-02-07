import mongoose from 'mongoose';

export interface IChat {
  id: string;
  name: string;
  platform: string;
  customerId: string;
  channelId: string; // Original channel ID from the platform
  participants?: string[];
  lastMessage?: string;
  lastMessageTime?: string;
  fields?: {
    [key: string]: any;
  };
  rawFields?: {
    [key: string]: any;
  };
}

const chatSchema = new mongoose.Schema<IChat>(
  {
    id: {
      type: String,
      required: true,
      unique: true,
    },
    name: {
      type: String,
      required: true,
    },
    platform: {
      type: String,
      required: true,
      index: true,
    },
    customerId: {
      type: String,
      required: true,
      index: true,
    },
    channelId: {
      type: String,
      required: true,
      index: true,
    },
    participants: {
      type: [String],
      default: [],
    },
    lastMessage: String,
    lastMessageTime: String,
    fields: {
      type: Map,
      of: mongoose.Schema.Types.Mixed,
      default: {},
    },
    rawFields: {
      type: Map,
      of: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
  }
);

// Compound indexes for efficient queries
chatSchema.index({ customerId: 1, platform: 1 });
chatSchema.index({ customerId: 1, lastMessageTime: -1 });

export const Chat = mongoose.models.Chat || mongoose.model<IChat>('Chat', chatSchema);
