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
    const courseId = searchParams.get('course_id');
    const search = searchParams.get('search');

    let query = supabase.from('resources').select('*, course:courses(code, name)');

    if (courseId) query = query.eq('course_id', courseId);
    if (search) query = query.ilike('title', `%${search}%`);

    const { data, error } = await query.order('created_at', { ascending: false });

    if (error) {
        console.error('Error fetching resources:', error);
        return jsonError('Failed to fetch resources.', 500);
    }

    return jsonSuccess(data);
}

export async function POST(request: NextRequest) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) return jsonError('Unauthorized.', 401);

    const role = user.user_metadata?.role;
    if (role !== 'faculty' && role !== 'admin') {
        return jsonError('Forbidden. Only faculty can upload resources.', 403);
    }

    let body: unknown;
    try { body = await request.json(); } catch { return jsonError('Invalid JSON.', 400); }

    const { title, description, course_id, file_url } = body as {
        title: string;
        description?: string;
        course_id?: string;
        file_url: string
    };

    if (!title || !file_url) {
        return jsonError('Missing title or file_url.', 400);
    }

    // If set for a specific course, check ownership
    if (course_id) {
        const { data: course } = await supabase.from('courses').select('professor_id').eq('id', course_id).single();
        if (course?.professor_id !== user.id && role !== 'admin') {
            return jsonError('Forbidden. You do not teach this course.', 403);
        }
    }

    const { data, error } = await supabase
        .from('resources')
        .insert({
            title,
            description,
            course_id,
            file_url,
            uploaded_by: user.id
        })
        .select()
        .single();

    if (error) {
        console.error('Error creating resource:', error);
        return jsonError('Failed to create resource.', 500);
    }

    return jsonSuccess(data, 201);
}
