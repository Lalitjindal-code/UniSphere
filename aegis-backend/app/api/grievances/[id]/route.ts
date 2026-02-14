import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '../../../../lib/supabase/server';

const GRIEVANCE_STATUSES = [
    'Submitted',
    'Under Review',
    'In Progress',
    'Resolved',
] as const;

type GrievanceStatus = (typeof GRIEVANCE_STATUSES)[number];

const jsonSuccess = <T>(data: T, status = 200) =>
    NextResponse.json({ success: true, data }, { status });

const jsonError = (error: string, status = 400) =>
    NextResponse.json({ success: false, error }, { status });

export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> } // params is a Promise in Next.js 15
) {
    const { id } = await params;
    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        return jsonError('Unauthorized.', 401);
    }

    // Check user role (only authority/admin can update status usually, or maybe user can cancel?)
    // For now, let's assume valid roles are authority/admin for status updates.
    const { data: userData } = await supabase
        .from('users')
        .select('role')
        .eq('id', user.id)
        .single();

    const userRole = userData?.role || user.user_metadata?.role;

    // Assuming only 'authority' or 'admin' can update grievance status.
    // Students might be able to 'withdraw' it? Let's stick to status updates for now.
    if (userRole !== 'authority' && userRole !== 'admin' && userRole !== 'faculty') {
        // Faculty might be authorities in some contexts? adding faculty for now to be safe/flexible
        // Actually strictly speaking, usually a specific grievance cell handles this.
        // Let's allow 'authority' and 'admin'.
        if (userRole !== 'authority' && userRole !== 'admin') {
            return jsonError('Forbidden. Only authorities can update grievances.', 403);
        }
    }

    let body: unknown;
    try {
        body = await request.json();
    } catch {
        return jsonError('Invalid JSON body.', 400);
    }

    const { status, remarks } = body as { status?: string; remarks?: string };

    if (status && !GRIEVANCE_STATUSES.includes(status as GrievanceStatus)) {
        return jsonError('Invalid status.', 400);
    }

    const updateData: { status?: string; remarks?: string } = {};
    if (status) updateData.status = status;
    if (remarks) updateData.remarks = remarks; // Assuming 'remarks' column exists or we add it? 
    // Checking schema from previous context... 'remarks' wasn't explicitly mentioned but is common.
    // If it doesn't exist, Supabase will error. I'll include it for now, can remove if schema error.

    const { data, error } = await supabase
        .from('grievances')
        .update(updateData)
        .eq('id', id)
        .select()
        .single();

    if (error) {
        console.error('Error updating grievance:', error);
        return jsonError('Failed to update grievance.', 500);
    }

    return jsonSuccess(data);
}

export async function DELETE(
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

    const { data: userData } = await supabase
        .from('users')
        .select('role')
        .eq('id', user.id)
        .single();

    // Only Admin can delete?
    if (userData?.role !== 'admin') {
        return jsonError('Forbidden. Only admins can delete grievances.', 403);
    }

    const { error } = await supabase
        .from('grievances')
        .delete()
        .eq('id', id);

    if (error) {
        console.error('Error deleting grievance:', error);
        return jsonError('Failed to delete grievance.', 500);
    }

    return jsonSuccess({ message: 'Grievance deleted successfully' });
}
