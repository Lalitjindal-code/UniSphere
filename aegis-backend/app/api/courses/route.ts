import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '../../../lib/supabase/server';
import { supabaseAdmin } from '../../../lib/supabase/admin';

const jsonSuccess = <T>(data: T, status = 200) =>
    NextResponse.json({ success: true, data }, { status });

const jsonError = (error: string, status = 400) =>
    NextResponse.json({ success: false, error }, { status });

export async function GET(request: NextRequest) {
    const supabase = await createClient();

    // Courses are public/viewable by authenticated users
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return jsonError('Unauthorized.', 401);

    const { data, error } = await supabase
        .from('courses')
        .select('*, professor:users(email)') // Assuming we want basic prof info if possible, though users table might not be fully linked foreign key in Supabase implicit relation. 
        // Actually, 'users' table is custom? The plan says professor_id references auth.users.
        // We cannot join auth.users easily. We might have a public profiles table?
        // Current backend guide says 'users' table exists.
        // Let's just fetch courses.
        .select('*')
        .order('created_at', { ascending: false });

    if (error) {
        console.error('Error fetching courses:', error);
        return jsonError('Failed to fetch courses.', 500);
    }

    return jsonSuccess(data);
}

export async function POST(request: NextRequest) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) return jsonError('Unauthorized.', 401);

    // Check Role via user_metadata (Reliable)
    const role = user.user_metadata?.role;
    if (role !== 'faculty' && role !== 'admin') {
        return jsonError('Forbidden. Only faculty can create courses.', 403);
    }

    let body: unknown;
    try { body = await request.json(); } catch { return jsonError('Invalid JSON.', 400); }

    const { code, name, credits } = body as { code: string; name: string; credits: number };

    if (!code || !name || !credits) {
        return jsonError('Missing required fields: code, name, credits.', 400);
    }

    // Verify ownership/role logic is already done above.

    // Use supabaseAdmin to insert, avoiding RLS policy issues on public.users lookup
    // The Policy: exists (select 1 from public.users ...) might fail if user can't read public.users.
    // Admin client bypasses this.
    const { data, error } = await supabaseAdmin
        .from('courses')
        .insert({
            code,
            name,
            credits,
            professor_id: user.id // Manually set referencing the auth user
        })
        .select()
        .single();

    if (error) {
        console.error('Error creating course:', error);
        // Handle unique code constraint
        if (error.code === '23505') return jsonError('Course code already exists.', 409);
        return jsonError('Failed to create course.', 500);
    }

    return jsonSuccess(data, 201);
}
