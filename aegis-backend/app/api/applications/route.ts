import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '../../../lib/supabase/server';

const APPLICATION_STATUSES = [
  'Submitted',
  'Under Review',
  'Shortlisted',
  'Accepted',
  'Rejected',
] as const;

type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

type CreateApplicationPayload = {
  opportunity_id: string;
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

  const { opportunity_id } = body as Partial<CreateApplicationPayload>;

  const missingFields: string[] = [];

  if (!isNonEmptyString(opportunity_id)) missingFields.push('opportunity_id');

  if (missingFields.length) {
    return jsonError(
      `Missing or invalid fields: ${missingFields.join(', ')}.`,
      400,
    );
  }

  try {
    if (typeof opportunity_id !== 'string' || !isValidUuid(opportunity_id)) {
      return jsonError('Invalid opportunity_id format.', 400);
    }

    const { data: opportunity, error: opportunityError } = await supabase
      .from('opportunities')
      .select('id')
      .eq('id', opportunity_id)
      .maybeSingle();

    if (opportunityError) {
      console.error('Supabase error checking opportunity:', opportunityError);
      return jsonError('Failed to validate opportunity.', 500);
    }

    if (!opportunity) {
      return jsonError('Invalid opportunity_id.', 400);
    }

    const { data: existing, error: existingError } = await supabase
      .from('applications')
      .select('id')
      .eq('opportunity_id', opportunity_id)
      .eq('student_id', user.id)
      .limit(1);

    if (existingError) {
      console.error('Supabase error checking applications:', existingError);
      return jsonError('Failed to verify application.', 500);
    }

    if (existing && existing.length > 0) {
      return jsonError('Application already exists.', 409);
    }

    const { data, error } = await supabase
      .from('applications')
      .insert({
        opportunity_id,
        student_id: user.id,
        status: 'Submitted',
      })
      .select('*')
      .single();

    if (error) {
      console.error('Supabase error creating application:', error);
      return jsonError('Failed to create application.', 500);
    }

    return jsonSuccess(data, 201);
  } catch (error) {
    console.error('Unexpected error creating application:', error);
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
  const studentId = searchParams.get('student_id');
  const opportunityId = searchParams.get('opportunity_id');
  const status = searchParams.get('status');

  if (studentId && !isValidUuid(studentId)) {
    return jsonError('Invalid student_id filter.', 400);
  }

  if (opportunityId && !isValidUuid(opportunityId)) {
    return jsonError('Invalid opportunity_id filter.', 400);
  }

  if (status && !APPLICATION_STATUSES.includes(status as ApplicationStatus)) {
    return jsonError('Invalid status filter.', 400);
  }

  try {
    let query = supabase
      .from('applications')
      .select('*')
      .order('created_at', { ascending: false });

    // Check user role
    const { data: userData } = await supabase
      .from('users')
      .select('role')
      .eq('id', user.id)
      .single();

    const role = userData?.role || user.user_metadata?.role;

    // Students can only see their own applications
    if (role === 'student') {
      query = query.eq('student_id', user.id);
    } else if (studentId) {
      query = query.eq('student_id', studentId);
    }

    if (opportunityId) query = query.eq('opportunity_id', opportunityId);
    if (status) query = query.eq('status', status);

    const { data, error } = await query;

    if (error) {
      console.error('Supabase error fetching applications:', error);
      return jsonError('Failed to fetch applications.', 500);
    }

    return jsonSuccess(data ?? []);
  } catch (error) {
    console.error('Unexpected error fetching applications:', error);
    return jsonError('Internal server error.', 500);
  }
}
