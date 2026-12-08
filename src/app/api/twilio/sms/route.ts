import { NextResponse } from 'next/server';
import { triggerEmergencySmsServer } from '@/lib/twilioService';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { qrId, reason, note, phone, location } = body;
    const ip = request.headers.get('x-forwarded-for') || '127.0.0.1';

    if (!qrId) {
      return NextResponse.json(
        { success: false, error: 'QR Tag ID is required.' },
        { status: 400 }
      );
    }

    const result = await triggerEmergencySmsServer(qrId, { reason, note, phone, location }, ip);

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
      { success: false, error: 'Alert NOT sent. Call 112 now if someone is hurt, or try again.' },
      { status: 500 }
    );
  }
}
