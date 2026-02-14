import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '../../../../lib/supabase/server';
import { supabaseAdmin } from '../../../../lib/supabase/admin';

const jsonSuccess = <T>(data: T, status = 200) =>
    NextResponse.json({ success: true, data }, { status });

const jsonError = (error: string, status = 400) =>
    NextResponse.json({ success: false, error }, { status });

export async function GET(request: NextRequest) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) return jsonError('Unauthorized.', 401);

    // Check Admin/Authority role
    const role = user.user_metadata?.role;
    if (role !== 'admin' && role !== 'authority') {
        return jsonError('Forbidden. Only admins/authorities can view stats.', 403);
    }

    try {
        // Parallelize queries for speed (using Admin client for accurate counts bypassing RLS)
        const [
            { count: totalGrievances },
            { count: resolvedGrievances },
            { count: pendingGrievances },
            { count: totalOpportunities },
            { count: totalApplications },
            { count: totalUsers }
        ] = await Promise.all([
            // Keep using supabase user client for items subject to RLS if desired, 
            // but for "System Stats" typically we want raw counts.
            // Let's use supabaseAdmin for ALL counts to be sure.
            // Note: imports need checking.

            // Wait, we need to import supabaseAdmin.
            // Let's assume we import it.

            supabaseAdmin.from('grievances').select('*', { count: 'exact', head: true }),
            supabaseAdmin.from('grievances').select('*', { count: 'exact', head: true }).eq('status', 'Resolved'),
            supabaseAdmin.from('grievances').select('*', { count: 'exact', head: true }).neq('status', 'Resolved'),
            supabaseAdmin.from('opportunities').select('*', { count: 'exact', head: true }),
            supabaseAdmin.from('applications').select('*', { count: 'exact', head: true }),
            supabaseAdmin.from('users').select('*', { count: 'exact', head: true })
        ]);

        return jsonSuccess({
            grievances: {
                total: totalGrievances || 0,
                resolved: resolvedGrievances || 0,
                pending: pendingGrievances || 0
            },
            opportunities: totalOpportunities || 0,
            applications: totalApplications || 0,
            users: totalUsers || 0
        });

    } catch (error) {
        console.error('Error fetching stats:', error);
        return jsonError('Failed to fetch stats.', 500);
    }
}
