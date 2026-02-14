import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '../../../lib/supabase/server';

const jsonSuccess = <T>(data: T, status = 200) =>
    NextResponse.json({ success: true, data }, { status });

const jsonError = (error: string, status = 400) =>
    NextResponse.json({ success: false, error }, { status });

export async function GET(request: NextRequest) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) return jsonError('Unauthorized.', 401);

    const { searchParams } = request.nextUrl;
    const status = searchParams.get('status');
    const category = searchParams.get('category'); // e.g. 'Project', 'Exam'

    let query = supabase.from('tasks').select('*').eq('user_id', user.id);

    if (status) query = query.eq('status', status);
    if (category) query = query.eq('category', category);

    const { data, error } = await query.order('deadline', { ascending: true });

    if (error) {
        console.error('Error fetching tasks:', error);
        return jsonError('Failed to fetch tasks.', 500);
    }

    return jsonSuccess(data);
}

export async function POST(request: NextRequest) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) return jsonError('Unauthorized.', 401);

    let body: unknown;
    try { body = await request.json(); } catch { return jsonError('Invalid JSON.', 400); }

    const { title, description, deadline, category } = body as {
        title: string;
        description?: string;
        deadline?: string;
        category?: string;
    };

    if (!title) {
        return jsonError('Title is required.', 400);
    }

    const { data, error } = await supabase
        .from('tasks')
        .insert({
            user_id: user.id,
            title,
            description,
            deadline,
            category: category || 'General',
            status: 'Pending'
        })
        .select()
        .single();

    if (error) {
        console.error('Error creating task:', error);
        return jsonError('Failed to create task.', 500);
    }

    return jsonSuccess(data, 201);
}
