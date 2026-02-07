import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import { Message } from '@/models/message';
import { Chat } from '@/models/chat';
import { getAuthFromRequest } from '@/lib/server-auth';
import { getIntegrationClient } from '@/lib/integration-app-client';
import { normalizeTimestamp, extractMessageContent, extractSenderInfo } from '@/lib/utils';

export async function POST(request: NextRequest) {
  try {
    const auth = getAuthFromRequest(request);
    if (!auth.customerId) {
      return NextResponse.json(
        { error: 'Customer ID is required' },
        { status: 400 }
      );
    }

    await connectToDatabase();
    const client = await getIntegrationClient(auth);

    // Get all connections
    const connectionsResponse = await client.connections.find();
    const connections = connectionsResponse.items || [];

    if (connections.length === 0) {
      return NextResponse.json({
        message: 'No connections found',
        messagesSynced: 0,
        chatsSynced: 0,
      });
    }

    let messagesSynced = 0;
    let chatsSynced = 0;

    // Sync chats and messages for each connection
    for (const connection of connections) {
      try {
        // Get chats
        const chatsResponse = await client
          .connection(connection.id)
          .action('get-chats')
          .execute();

        if (chatsResponse.items) {
          for (const chat of chatsResponse.items) {
            const originalChannelId = chat.id || chat.fields?.id || chat.rawFields?.id;
            if (!originalChannelId) continue;
            
            const chatId = `${connection.id}-${originalChannelId}`;
            const chatName = chat.fields?.name || chat.rawFields?.name || chat.name || 'Unnamed Chat';
            const platform = connection.integration?.key || 'unknown';

            await Chat.findOneAndUpdate(
              { id: chatId, customerId: auth.customerId },
              {
                id: chatId,
                name: chatName,
                platform,
                customerId: auth.customerId,
                channelId: String(originalChannelId),
                participants: chat.fields?.participants || chat.rawFields?.participants || [],
                lastMessage: chat.fields?.lastMessage || chat.rawFields?.lastMessage,
                lastMessageTime: normalizeTimestamp(
                  chat.fields?.lastMessageTime || chat.rawFields?.lastMessageTime
                ),
                fields: chat.fields || {},
                rawFields: chat.rawFields || {},
              },
              { upsert: true }
            );
            chatsSynced++;
          }
        }

        // Get messages for each chat
        if (chatsResponse.items) {
          for (const chat of chatsResponse.items) {
            const originalChannelId = chat.id || chat.fields?.id || chat.rawFields?.id;
            if (!originalChannelId) continue;

            try {
              const messagesResponse = await client
                .connection(connection.id)
                .action('get-messages')
                .execute({
                  channelId: String(originalChannelId),
                  cursor: '',
                });

              if (messagesResponse.items) {
                for (const msg of messagesResponse.items) {
                  const messageId = `${connection.id}-${msg.id || msg.fields?.id || msg.rawFields?.id || Date.now()}`;
                  const content = extractMessageContent(msg.fields, msg.rawFields);
                  const sender = extractSenderInfo(msg.fields, msg.rawFields);
                  const timestamp = normalizeTimestamp(
                    msg.fields?.timestamp || msg.rawFields?.timestamp || msg.timestamp
                  );
                  const platform = connection.integration?.key || 'unknown';

                  await Message.findOneAndUpdate(
                    { id: messageId, customerId: auth.customerId },
                    {
                      id: messageId,
                      content,
                      senderId: sender.id,
                      senderName: sender.name,
                      timestamp,
                      channelId: String(originalChannelId),
                      platform,
                      customerId: auth.customerId,
                      fields: msg.fields || {},
                      rawFields: msg.rawFields || {},
                    },
                    { upsert: true }
                  );
                  messagesSynced++;
                }
              }
            } catch (error) {
              console.error(`Error syncing messages for chat ${originalChannelId}:`, error);
              // Continue with other chats
            }
          }
        }
      } catch (error) {
        console.error(`Error syncing connection ${connection.id}:`, error);
        // Continue with other connections
      }
    }

    return NextResponse.json({
      message: 'Sync completed',
      messagesSynced,
      chatsSynced,
    });
  } catch (error) {
    console.error('Error in POST /api/messages/sync:', error);
    return NextResponse.json(
      {
        error: 'Failed to sync messages',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
