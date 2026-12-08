import { NextResponse } from 'next/server';
import { triggerMaskedCallServer } from '@/lib/twilioService';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { qrId, callerPhone, phone, target } = body;
    const userPhone = callerPhone || phone || '';
    const ip = request.headers.get('x-forwarded-for') || '127.0.0.1';

    if (!qrId) {
      return NextResponse.json(
        { success: false, error: 'QR Tag ID is required.' },
        { status: 400 }
      );
    }

    const result = await triggerMaskedCallServer(
      qrId,
      userPhone,
      target === 'emergency' || target === 'contact' ? 'emergency' : 'owner',
      ip
    );

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error, code: result.code },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: result.message,
    });
  } catch {
    return NextResponse.json(
      { success: false, error: "The call didn't go through. Call 112 now if someone is hurt, or try again." },
      { status: 500 }
    );
  }
}
