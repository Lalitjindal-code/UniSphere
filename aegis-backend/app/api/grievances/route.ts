import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '../../../lib/supabase/server';

const GRIEVANCE_PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'] as const;
const GRIEVANCE_STATUSES = [
  'Submitted',
  'Under Review',
  'In Progress',
  'Resolved',
] as const;

type GrievancePriority = (typeof GRIEVANCE_PRIORITIES)[number];
type GrievanceStatus = (typeof GRIEVANCE_STATUSES)[number];

type CreateGrievancePayload = {
  title: string;
  description: string;
  category: string;
  priority: GrievancePriority;
  location: string;
  is_anonymous: boolean;
};

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0;

const isValidUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );

const jsonSuccess = <T>(data: T, status = 200) =>
  NextResponse.json({ success: true, data }, { status });

const jsonError = (error: string, status = 400) =>
  NextResponse.json({ success: false, error }, { status });

import { analyzeText } from '../../../lib/ai/analyzer';

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return jsonError('Unauthorized.', 401);
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return jsonError('Invalid JSON body.', 400);
  }

  if (!body || typeof body !== 'object') {
    return jsonError('Invalid request body.', 400);
  }

  const {
    title,
    description,
    category,
    priority,
    location,
    is_anonymous,
  } = body as Partial<CreateGrievancePayload>;

  const missingFields: string[] = [];

  if (!isNonEmptyString(title)) missingFields.push('title');
  if (!isNonEmptyString(description)) missingFields.push('description');
  // category & priority are now optional (auto-filled)
  if (!isNonEmptyString(location)) missingFields.push('location');
  if (typeof is_anonymous !== 'boolean') missingFields.push('is_anonymous');

  if (missingFields.length) {
    return jsonError(
      `Missing or invalid fields: ${missingFields.join(', ')}.`,
      400,
    );
  }

  // Auto-Analyze if missing
  let finalCategory = category;
  let finalPriority = priority;

  if (!finalCategory || !finalPriority) {
    const analysis = analyzeText(`${title} ${description}`);
    if (!finalCategory) finalCategory = analysis.suggestedCategory;
    if (!finalPriority) finalPriority = analysis.suggestedPriority;
  }

  if (finalPriority && !GRIEVANCE_PRIORITIES.includes(finalPriority as GrievancePriority)) {
    return jsonError('Invalid priority value.', 400);
  }

  try {
    const { data, error } = await supabase
      .from('grievances')
      .insert({
        title,
        description,
        category: finalCategory,
        priority: finalPriority,
        location,
        is_anonymous,
        user_id: user.id,
        status: 'Submitted',
      })
      .select('*')
      .single();

    if (error) {
      console.error('Supabase error creating grievance:', error);
      return jsonError('Failed to create grievance.', 500);
    }

    return jsonSuccess(data, 201);
  } catch (error) {
    console.error('Unexpected error creating grievance:', error);
    return jsonError('Internal server error.', 500);
  }
}

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return jsonError('Unauthorized.', 401);
  }

  const { searchParams } = request.nextUrl;
  const userId = searchParams.get('user_id');
  const status = searchParams.get('status');
  const priority = searchParams.get('priority');

  if (userId && !isValidUuid(userId)) {
    return jsonError('Invalid user_id filter.', 400);
  }

  if (status && !GRIEVANCE_STATUSES.includes(status as GrievanceStatus)) {
    return jsonError('Invalid status filter.', 400);
  }

  if (priority && !GRIEVANCE_PRIORITIES.includes(priority as GrievancePriority)) {
    return jsonError('Invalid priority filter.', 400);
  }

  try {
    let query = supabase
      .from('grievances')
      .select('*')
      .order('created_at', { ascending: false });

    // TODO: Add Role-Based Access Control logic here.
    // For now, users can only see their own grievances unless they are authorities?
    // Implementing strict "own grievances" policy for now if no specific logic exists.
    // If Admin/Authority logic is added, this needs update.
    // However, the original code allowed filtering by any user_id.
    // Determining role is needed for correct filtering.

    // Check user role
    const { data: userData } = await supabase
      .from('users')
      .select('role')
      .eq('id', user.id)
      .single();

    const userRole = userData?.role || user.user_metadata?.role;

    if (userRole === 'student') {
      query = query.eq('user_id', user.id);
    } else if (userId) {
      query = query.eq('user_id', userId);
    }

    if (status) query = query.eq('status', status);
    if (priority) query = query.eq('priority', priority);

    const { data, error } = await query;

    if (error) {
      console.error('Supabase error fetching grievances:', error);
      return jsonError('Failed to fetch grievances.', 500);
    }

    return jsonSuccess(data ?? []);
  } catch (error) {
    console.error('Unexpected error fetching grievances:', error);
    return jsonError('Internal server error.', 500);
  }
}
