import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '../../../../lib/supabase/admin';

export async function POST(request: NextRequest) {
    let body;

    try {
        body = await request.json();
    } catch {
        return NextResponse.json(
            { success: false, error: 'Invalid JSON body.' },
            { status: 400 }
        );
    }

    const { email, password, role } = body;

    console.log('Signup Attempt:', { email, role });

    if (!email || !password || !role) {
        return NextResponse.json(
            { success: false, error: 'Missing email, password, or role.' },
            { status: 400 }
        );
    }

    const cleanedEmail = email.trim();
    const cleanedPassword = password.trim();

    if (!['student', 'faculty', 'authority', 'admin'].includes(role)) {
        return NextResponse.json(
            { success: false, error: 'Invalid role.' },
            { status: 400 }
        );
    }

    // Use Admin client to bypass rate limits and auto-confirm email
    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
        email: cleanedEmail,
        password: cleanedPassword,
        email_confirm: true, // Auto-confirm the user
        user_metadata: { role }
    });

    if (authError) {
        console.error('Auth Error:', authError);
        return NextResponse.json(
            { success: false, error: authError.message },
            { status: 400 }
        );
    }

    if (!authData.user) {
        return NextResponse.json(
            { success: false, error: 'User creation failed.' },
            { status: 500 }
        );
    }

    // Create the user profile in the 'users' table
    const { error: profileError } = await supabaseAdmin
        .from('users')
        .insert({
            id: authData.user.id,
            email: cleanedEmail,
            role: role,
        });

    if (profileError) {
        console.error('Error creating user profile:', profileError);
        // If it's a duplicate key error, we can ignore it (trigger likely handled it)
        if (profileError.code !== '23505') {
            return NextResponse.json(
                { success: false, error: 'Failed to create user profile.' },
                { status: 500 }
            );
        }
    }

    return NextResponse.json({ success: true, data: authData.user });
}
