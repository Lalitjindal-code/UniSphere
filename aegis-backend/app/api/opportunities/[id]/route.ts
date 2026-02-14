import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '../../../../lib/supabase/server';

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

    // Check if user is the faculty who created specific opportunity or admin
    const { data: opportunity, error: fetchError } = await supabase
        .from('opportunities')
        .select('faculty_id')
        .eq('id', id)
        .single();

    if (fetchError || !opportunity) {
        return jsonError('Opportunity not found.', 404);
    }

    // Check ownership
    // Assuming admins can also edit? For now strict ownership.
    if (opportunity.faculty_id !== user.id) {
        // Check if admin
        const { data: userData } = await supabase.from('users').select('role').eq('id', user.id).single();
        if (userData?.role !== 'admin') {
            return jsonError('Forbidden. You can only edit your own opportunities.', 403);
        }
    }

    let body: unknown;
    try {
        body = await request.json();
    } catch {
        return jsonError('Invalid JSON body.', 400);
    }

    const { title, description, skills, deadline } = body as any;
    const updateData: any = {};
    if (title) updateData.title = title;
    if (description) updateData.description = description;
    if (skills) updateData.skills = skills;
    if (deadline) updateData.deadline = deadline;

    const { data, error } = await supabase
        .from('opportunities')
        .update(updateData)
        .eq('id', id)
        .select()
        .single();

    if (error) {
        console.error('Error updating opportunity:', error);
        return jsonError('Failed to update opportunity.', 500);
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

    // Check if user is the faculty who created specific opportunity or admin
    const { data: opportunity, error: fetchError } = await supabase
        .from('opportunities')
        .select('faculty_id')
        .eq('id', id)
        .single();

    if (fetchError || !opportunity) {
        return jsonError('Opportunity not found.', 404);
    }

    if (opportunity.faculty_id !== user.id) {
        const { data: userData } = await supabase.from('users').select('role').eq('id', user.id).single();
        if (userData?.role !== 'admin') {
            return jsonError('Forbidden. You can only delete your own opportunities.', 403);
        }
    }

    const { error } = await supabase
        .from('opportunities')
        .delete()
        .eq('id', id);

    if (error) {
        console.error('Error deleting opportunity:', error);
        return jsonError('Failed to delete opportunity.', 500);
    }

    return jsonSuccess({ message: 'Opportunity deleted successfully' });
}
