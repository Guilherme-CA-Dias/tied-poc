import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import { Chat } from '@/models/chat';
import { getAuthFromRequest } from '@/lib/server-auth';

export async function GET(request: NextRequest) {
  try {
    const auth = getAuthFromRequest(request);
    if (!auth.customerId) {
      return NextResponse.json(
        { error: 'Customer ID is required' },
        { status: 400 }
      );
    }

    const { searchParams } = new URL(request.url);
    const platform = searchParams.get('platform');

    await connectToDatabase();

    const query: any = { customerId: auth.customerId };
    if (platform) {
      query.platform = platform;
    }

    const chats = await Chat.find(query)
      .sort({ lastMessageTime: -1 })
      .lean();

    return NextResponse.json({ chats });
  } catch (error) {
    console.error('Error in GET /api/chats:', error);
    return NextResponse.json(
      {
        error: 'Failed to fetch chats',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
