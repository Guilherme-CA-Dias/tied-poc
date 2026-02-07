"use client";

import { useState, useEffect, useCallback } from "react";
import {
  MainContainer,
  ChatList,
  Conversation,
  ConversationHeader,
  MessageList,
  Message,
  MessageInput,
  Sidebar,
  Avatar,
} from "@chatscope/chat-ui-kit-react";
import "@chatscope/chat-ui-kit-styles/dist/default/styles.min.css";
import { format } from "date-fns";
import { RefreshCw, MessageSquare, Loader2 } from "lucide-react";
import useSWR from "swr";
import { authenticatedFetcher, getAuthHeaders } from "@/lib/fetch-utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface Chat {
  id: string;
  name: string;
  platform: string;
  channelId: string;
  lastMessage?: string;
  lastMessageTime?: string;
  participants?: string[];
}

interface MessageData {
  id: string;
  content: string;
  senderId: string;
  senderName: string;
  timestamp: string;
  channelId: string;
  platform: string;
}

const PLATFORM_COLORS: Record<string, string> = {
  slack: "bg-purple-500",
  whatsapp: "bg-green-500",
  "apple-messages": "bg-blue-500",
  imessage: "bg-blue-500",
  salesforce: "bg-blue-600",
  default: "bg-gray-500",
};

const PLATFORM_NAMES: Record<string, string> = {
  slack: "Slack",
  whatsapp: "WhatsApp",
  "apple-messages": "Apple Messages",
  imessage: "iMessage",
  salesforce: "Salesforce",
};

export default function MessagesPage() {
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState<string | null>(null);

  // Check for persistent sync status
  useEffect(() => {
    const stored = localStorage.getItem("messagesSyncStatus");
    if (stored) {
      setSyncStatus(stored);
      setIsSyncing(stored === "syncing");
    }
  }, []);

  // Fetch chats
  const {
    data: chatsData,
    error: chatsError,
    isLoading: chatsLoading,
    mutate: mutateChats,
  } = useSWR<{ chats: Chat[] }>("/api/chats", authenticatedFetcher, {
    refreshInterval: 30000, // Refresh every 30 seconds
  });

  // Fetch messages for selected chat
  const selectedChat = chats.find((chat) => chat.id === selectedChatId);
  const {
    data: messagesData,
    error: messagesError,
    isLoading: messagesLoading,
    mutate: mutateMessages,
  } = useSWR<{ messages: MessageData[] }>(
    selectedChat?.channelId ? `/api/messages?channelId=${selectedChat.channelId}` : null,
    authenticatedFetcher,
    {
      refreshInterval: 30000, // Refresh every 30 seconds
    }
  );

  const handleSync = useCallback(async () => {
    try {
      setIsSyncing(true);
      setSyncStatus("syncing");
      localStorage.setItem("messagesSyncStatus", "syncing");

      const response = await fetch("/api/messages/sync", {
        method: "POST",
        headers: getAuthHeaders(),
      });

      if (!response.ok) {
        throw new Error("Sync failed");
      }

      const data = await response.json();
      setSyncStatus(`Synced ${data.messagesSynced} messages and ${data.chatsSynced} chats`);
      localStorage.setItem("messagesSyncStatus", `Synced ${data.messagesSynced} messages and ${data.chatsSynced} chats`);

      // Refresh data
      await Promise.all([mutateChats(), mutateMessages()]);

      // Clear status after 5 seconds
      setTimeout(() => {
        setSyncStatus(null);
        localStorage.removeItem("messagesSyncStatus");
      }, 5000);
    } catch (error) {
      console.error("Error syncing messages:", error);
      setSyncStatus("Sync failed");
      localStorage.setItem("messagesSyncStatus", "Sync failed");
      setTimeout(() => {
        setSyncStatus(null);
        localStorage.removeItem("messagesSyncStatus");
      }, 5000);
    } finally {
      setIsSyncing(false);
      localStorage.removeItem("messagesSyncStatus");
    }
  }, [mutateChats, mutateMessages]);

  const chats = chatsData?.chats || [];
  const messages = messagesData?.messages || [];

  // Convert messages to ChatScope format
  const chatScopeMessages = messages.map((msg) => {
    const isCurrentUser = false; // You can determine this based on your auth
    return {
      id: msg.id,
      message: msg.content,
      sender: msg.senderName,
      direction: isCurrentUser ? "outgoing" : "incoming",
      position: "single",
      timestamp: format(new Date(msg.timestamp), "HH:mm"),
      date: format(new Date(msg.timestamp), "MMM d, yyyy"),
    };
  });

  // Group messages by date
  const groupedMessages: any[] = [];
  let currentDate = "";
  chatScopeMessages.forEach((msg) => {
    if (msg.date !== currentDate) {
      groupedMessages.push({
        type: "date",
        date: msg.date,
      });
      currentDate = msg.date;
    }
    groupedMessages.push(msg);
  });

  return (
    <div className="h-[calc(100vh-8rem)] flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-bold">Messages</h1>
        <div className="flex items-center gap-2">
          {syncStatus && (
            <span className="text-sm text-gray-600 dark:text-gray-400">
              {syncStatus}
            </span>
          )}
          <Button
            onClick={handleSync}
            disabled={isSyncing}
            variant="outline"
            size="sm"
          >
            {isSyncing ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Syncing...
              </>
            ) : (
              <>
                <RefreshCw className="mr-2 h-4 w-4" />
                Sync Messages
              </>
            )}
          </Button>
        </div>
      </div>

      <div className="flex-1 border rounded-lg overflow-hidden">
        <MainContainer responsive>
          <Sidebar position="left" scrollable>
            <ChatList>
              {chatsLoading ? (
                <div className="p-4 text-center">
                  <Loader2 className="h-6 w-6 animate-spin mx-auto" />
                </div>
              ) : chatsError ? (
                <div className="p-4 text-center text-red-500">
                  Error loading chats
                </div>
              ) : chats.length === 0 ? (
                <div className="p-4 text-center text-gray-500">
                  No chats found. Click "Sync Messages" to fetch chats.
                </div>
              ) : (
                chats.map((chat) => (
                  <Conversation
                    key={chat.id}
                    name={chat.name}
                    lastSenderName={chat.lastMessage ? "Last message" : undefined}
                    info={
                      <div className="flex items-center gap-2">
                        {chat.lastMessageTime && (
                          <span>{format(new Date(chat.lastMessageTime), "MMM d")}</span>
                        )}
                        <Badge
                          className={cn(
                            "text-xs text-white",
                            PLATFORM_COLORS[chat.platform.toLowerCase()] ||
                              PLATFORM_COLORS.default
                          )}
                        >
                          {PLATFORM_NAMES[chat.platform.toLowerCase()] || chat.platform}
                        </Badge>
                      </div>
                    }
                    active={selectedChatId === chat.id}
                    onClick={() => setSelectedChatId(chat.id)}
                  >
                    <Avatar
                      src={undefined}
                      name={chat.name}
                      status="available"
                    />
                  </Conversation>
                ))
              )}
            </ChatList>
          </Sidebar>

          <Conversation>
            {selectedChat ? (
              <>
                <ConversationHeader>
                  <ConversationHeader.Back />
                  <Avatar
                    src={undefined}
                    name={selectedChat.name}
                    status="available"
                  />
                  <ConversationHeader.Content
                    userName={selectedChat.name}
                    info={
                      selectedChat.platform
                        ? PLATFORM_NAMES[selectedChat.platform.toLowerCase()] ||
                          selectedChat.platform
                        : undefined
                    }
                  />
                </ConversationHeader>
                <MessageList>
                  {messagesLoading ? (
                    <div className="p-4 text-center">
                      <Loader2 className="h-6 w-6 animate-spin mx-auto" />
                    </div>
                  ) : messagesError ? (
                    <div className="p-4 text-center text-red-500">
                      Error loading messages
                    </div>
                  ) : groupedMessages.length === 0 ? (
                    <div className="p-4 text-center text-gray-500">
                      No messages in this chat
                    </div>
                  ) : (
                    groupedMessages.map((msg, index) => {
                      if (msg.type === "date") {
                        return (
                          <div
                            key={`date-${index}`}
                            className="text-center text-sm text-gray-500 dark:text-gray-400 py-2"
                          >
                            {msg.date}
                          </div>
                        );
                      }
                      return (
                        <Message
                          key={msg.id}
                          model={{
                            message: msg.message,
                            sender: msg.sender,
                            direction: msg.direction,
                            position: msg.position,
                          }}
                        >
                          <Message.Header
                            sender={msg.sender}
                            sentTime={msg.timestamp}
                          />
                          <Badge
                            className={cn(
                              "ml-2 text-xs",
                              PLATFORM_COLORS[selectedChat.platform.toLowerCase()] ||
                                PLATFORM_COLORS.default
                            )}
                          >
                            {PLATFORM_NAMES[selectedChat.platform.toLowerCase()] ||
                              selectedChat.platform}
                          </Badge>
                        </Message>
                      );
                    })
                  )}
                </MessageList>
                <MessageInput
                  placeholder="Type message here..."
                  disabled
                  attachButton={false}
                />
              </>
            ) : (
              <div className="flex items-center justify-center h-full">
                <div className="text-center">
                  <MessageSquare className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-500 dark:text-gray-400">
                    Select a chat to view messages
                  </p>
                </div>
              </div>
            )}
          </Conversation>
        </MainContainer>
      </div>
    </div>
  );
}
