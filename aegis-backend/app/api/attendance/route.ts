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
    const date = searchParams.get('date');

    let query = supabase.from('attendance').select('*');

    const role = user.user_metadata?.role;

    if (role === 'student') {
        query = query.eq('student_id', user.id);
        if (courseId) query = query.eq('course_id', courseId);
    } else if (role === 'faculty') {
        if (!courseId) return jsonError('Course ID required for faculty view.', 400);

        // Verify ownership
        const { data: course } = await supabase.from('courses').select('professor_id').eq('id', courseId).single();
        if (course?.professor_id !== user.id) return jsonError('Forbidden.', 403);

        query = query.eq('course_id', courseId);
        if (date) query = query.eq('date', date);
    } else {
        // Admin?
        if (role !== 'admin') return jsonError('Forbidden.', 403);
    }

    const { data, error } = await query.order('date', { ascending: false });

    if (error) {
        console.error('Error fetching attendance:', error);
        return jsonError('Failed to fetch attendance.', 500);
    }

    return jsonSuccess(data);
}

export async function POST(request: NextRequest) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) return jsonError('Unauthorized.', 401);

    const role = user.user_metadata?.role;
    if (role !== 'faculty') return jsonError('Forbidden. Only faculty can mark attendance.', 403);

    let body: unknown;
    try { body = await request.json(); } catch { return jsonError('Invalid JSON.', 400); }

    const { course_id, student_id, status, date } = body as {
        course_id: string;
        student_id: string;
        status: string;
        date?: string
    };

    if (!course_id || !student_id || !status) {
        return jsonError('Missing required fields.', 400);
    }

    if (!['Present', 'Absent', 'Excused'].includes(status)) {
        return jsonError('Invalid status. Must be Present, Absent, or Excused.', 400);
    }

    // Verify ownership
    const { data: course } = await supabase.from('courses').select('professor_id').eq('id', course_id).single();
    if (course?.professor_id !== user.id) return jsonError('Forbidden. You do not teach this course.', 403);

    const attendanceDate = date || new Date().toISOString().split('T')[0]; // Default to today

    const { data, error } = await supabase
        .from('attendance')
        .insert({
            course_id,
            student_id,
            status,
            date: attendanceDate
        })
        .select()
        .single();

    if (error) {
        console.error('Error marking attendance:', error);
        return jsonError('Failed to mark attendance.', 500);
    }

    return jsonSuccess(data, 201);
}
