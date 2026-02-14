import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '../../../../lib/supabase/server';

export async function POST(request: NextRequest) {
    const supabase = await createClient();
    let body;

    try {
        body = await request.json();
    } catch {
        return NextResponse.json(
            { success: false, error: 'Invalid JSON body.' },
            { status: 400 }
        );
    }

    const { email, password } = body;

    if (!email || !password) {
        return NextResponse.json(
            { success: false, error: 'Missing email or password.' },
            { status: 400 }
        );
    }

    const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
    });

    if (error) {
        return NextResponse.json(
            { success: false, error: error.message },
            { status: 401 }
        );
    }

    return NextResponse.json({ success: true });
}
