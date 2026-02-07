import mongoose from 'mongoose';

export interface IMessage {
  id: string;
  content: string;
  senderId: string;
  senderName: string;
  timestamp: string;
  channelId: string;
  platform: string;
  customerId: string;
  fields?: {
    [key: string]: any;
  };
  rawFields?: {
    [key: string]: any;
  };
}

const messageSchema = new mongoose.Schema<IMessage>(
  {
    id: {
      type: String,
      required: true,
      unique: true,
    },
    content: {
      type: String,
      required: true,
    },
    senderId: {
      type: String,
      required: true,
    },
    senderName: {
      type: String,
      required: true,
    },
    timestamp: {
      type: String,
      required: true,
    },
    channelId: {
      type: String,
      required: true,
      index: true,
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
messageSchema.index({ customerId: 1, channelId: 1 });
messageSchema.index({ customerId: 1, platform: 1 });
messageSchema.index({ customerId: 1, timestamp: -1 });

export const Message = mongoose.models.Message || mongoose.model<IMessage>('Message', messageSchema);
