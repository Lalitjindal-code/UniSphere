import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '../../../../lib/supabase/server';

const APPLICATION_STATUSES = [
    'Submitted',
    'Under Review',
    'Shortlisted',
    'Accepted',
    'Rejected',
] as const;

type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

const jsonSuccess = <T>(data: T, status = 200) =>
    NextResponse.json({ success: true, data }, { status });

const jsonError = (error: string, status = 400) =>
    NextResponse.json({ success: false, error }, { status });

export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id } = await params;
    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        return jsonError('Unauthorized.', 401);
    }

    // To update an application status, you should probably be the FACULTY who owns the opportunity
    // OR an admin.

    // 1. Get the application to find the opportunity_id
    const { data: application, error: appError } = await supabase
        .from('applications')
        .select('opportunity_id')
        .eq('id', id)
        .single();

    if (appError || !application) {
        return jsonError('Application not found.', 404);
    }

    // 2. Get the opportunity to check faculty_id
    const { data: opportunity, error: oppError } = await supabase
        .from('opportunities')
        .select('faculty_id')
        .eq('id', application.opportunity_id)
        .single();

    if (oppError || !opportunity) {
        return jsonError('Related opportunity not found.', 404);
    }

    // 3. Check permissions
    if (opportunity.faculty_id !== user.id) {
        const { data: userData } = await supabase.from('users').select('role').eq('id', user.id).single();
        const role = userData?.role || user.user_metadata?.role;
        if (role !== 'admin') {
            return jsonError('Forbidden. You can only update applications for your own opportunities.', 403);
        }
    }

    let body: unknown;
    try {
        body = await request.json();
    } catch {
        return jsonError('Invalid JSON body.', 400);
    }

    const { status } = body as { status?: string };

    if (status && !APPLICATION_STATUSES.includes(status as ApplicationStatus)) {
        return jsonError('Invalid status.', 400);
    }

    const { data, error } = await supabase
        .from('applications')
        .update({ status })
        .eq('id', id)
        .select()
        .single();

    if (error) {
        console.error('Error updating application:', error);
        return jsonError('Failed to update application.', 500);
    }

    return jsonSuccess(data);
}
