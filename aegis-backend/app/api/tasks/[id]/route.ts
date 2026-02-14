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
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) return jsonError('Unauthorized.', 401);

    let body: unknown;
    try { body = await request.json(); } catch { return jsonError('Invalid JSON.', 400); }

    const { title, description, deadline, status, category } = body as any;

    // Strict ownership check (RLS handles it too, but good to check)
    // We can just try to update where user_id = user.id

    const updateData: any = {};
    if (title) updateData.title = title;
    if (description) updateData.description = description;
    if (deadline) updateData.deadline = deadline;
    if (status) updateData.status = status;
    if (category) updateData.category = category;

    const { data, error } = await supabase
        .from('tasks')
        .update(updateData)
        .eq('id', id)
        .eq('user_id', user.id) // Ensure ownership
        .select()
        .single();

    if (error) {
        console.error('Error updating task:', error);
        return jsonError('Failed to update task.', 500);
    }

    if (!data) return jsonError('Task not found or permission denied.', 404);

    return jsonSuccess(data);
}

export async function DELETE(
    request: NextRequest,
    paramsContext: { params: Promise<{ id: string }> }
) {
    const { id } = await paramsContext.params;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) return jsonError('Unauthorized.', 401);

    const { error } = await supabase
        .from('tasks')
        .delete()
        .eq('id', id)
        .eq('user_id', user.id); // Ensure ownership

    if (error) {
        console.error('Error deleting task:', error);
        return jsonError('Failed to delete task.', 500);
    }

    return jsonSuccess({ message: 'Task deleted successfully' });
}
