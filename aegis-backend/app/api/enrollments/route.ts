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

    let query = supabase.from('enrollments').select('*, course:courses(*)');

    // Role check
    const role = user.user_metadata?.role;

    if (role === 'student') {
        // Students see only their own
        query = query.eq('student_id', user.id);
    } else if (role === 'faculty') {
        // Faculty can see enrollments for their courses
        // This is trickier with simple query. 
        // If course_id is provided, check if faculty owns it.
        if (courseId) {
            // Check ownership
            const { data: course } = await supabase.from('courses').select('professor_id').eq('id', courseId).single();
            if (course?.professor_id !== user.id) {
                return jsonError('Forbidden. You do not teach this course.', 403);
            }
            query = query.eq('course_id', courseId);
        } else {
            // Complex query needed to get all students in ALL my courses.
            // For now, let's return limited set or empty to avoid leaking.
            // Or maybe just allow listing all if not huge? secure approach:
            // Get my courses first
            const { data: myCourses } = await supabase.from('courses').select('id').eq('professor_id', user.id);
            const myCourseIds = myCourses?.map(c => c.id) || [];
            if (myCourseIds.length > 0) {
                query = query.in('course_id', myCourseIds);
            } else {
                return jsonSuccess([]);
            }
        }
    }

    const { data, error } = await query;
    if (error) {
        console.error('Error fetching enrollments:', error);
        return jsonError('Failed to fetch enrollments.', 500);
    }
    return jsonSuccess(data);
}

export async function POST(request: NextRequest) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) return jsonError('Unauthorized.', 401);

    const role = user.user_metadata?.role;
    if (role !== 'student') {
        return jsonError('Forbidden. Only students can enroll in courses.', 403);
    }

    let body: unknown;
    try { body = await request.json(); } catch { return jsonError('Invalid JSON.', 400); }

    const { course_id, semester } = body as { course_id: string; semester: string };

    if (!course_id || !semester) {
        return jsonError('Missing course_id or semester.', 400);
    }

    // Verify course exists
    const { data: course, error: cError } = await supabase.from('courses').select('id').eq('id', course_id).single();
    if (cError || !course) return jsonError('Course not found.', 404);

    const { data, error } = await supabase
        .from('enrollments')
        .insert({
            student_id: user.id,
            course_id,
            semester
        })
        .select()
        .single();

    if (error) {
        console.error('Error enrolling:', error);
        if (error.code === '23505') return jsonError('Already enrolled in this course.', 409);
        return jsonError('Failed to enroll.', 500);
    }

    return jsonSuccess(data, 201);
}
