import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '../../../lib/supabase/server';
import { supabaseAdmin } from '../../../lib/supabase/admin';

type CreateOpportunityPayload = {
  title: string;
  description: string;
  skills: string;
  deadline: string;
};

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0;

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

  // Check if user is a faculty
  const { data: userData, error: userError } = await supabase
    .from('users')
    .select('role')
    .eq('id', user.id)
    .single();



  // Fallback to user_metadata if table lookup fails
  const role = userData?.role || user.user_metadata?.role;

  if (!role || role !== 'faculty') {
    return jsonError('Forbidden. Only faculty can post opportunities.', 403);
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

  const { title, description, skills, deadline } =
    body as Partial<CreateOpportunityPayload>;

  const missingFields: string[] = [];

  if (!isNonEmptyString(title)) missingFields.push('title');
  if (!isNonEmptyString(description)) missingFields.push('description');
  if (!isNonEmptyString(skills)) missingFields.push('skills');
  if (!isNonEmptyString(deadline)) missingFields.push('deadline');

  if (missingFields.length) {
    return jsonError(
      `Missing or invalid fields: ${missingFields.join(', ')}.`,
      400,
    );
  }

  // TypeScript check (already validated by isNonEmptyString above effectively, but explicit check needed)
  if (typeof deadline !== 'string') {
    return jsonError('Invalid deadline format.', 400);
  }

  const parsedDeadline = new Date(deadline);
  if (Number.isNaN(parsedDeadline.getTime())) {
    return jsonError('Invalid deadline value.', 400);
  }

  try {
    const { data, error } = await supabase
      .from('opportunities')
      .insert({
        title,
        description,
        skills,
        deadline: parsedDeadline.toISOString(),
        faculty_id: user.id,
      })
      .select('*')
      .single();

    if (error) {
      console.error('Supabase error creating opportunity:', error);
      return jsonError('Failed to create opportunity.', 500);
    }

    return jsonSuccess(data, 201);
  } catch (error) {
    console.error('Unexpected error creating opportunity:', error);
    return jsonError('Internal server error.', 500);
  }
}

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { searchParams } = request.nextUrl;
  const skills = searchParams.get('skills');
  const active = searchParams.get('active');

  if (active && !['true', 'false', '1', '0'].includes(active)) {
    return jsonError('Invalid active filter.', 400);
  }

  try {
    let query = supabase
      .from('opportunities')
      .select('*')
      .order('deadline', { ascending: true });

    if (skills) {
      query = query.ilike('skills', `%${skills}%`);
    }

    if (active === 'true' || active === '1') {
      query = query.gte('deadline', new Date().toISOString());
    }

    const { data, error } = await query;

    if (error) {
      console.error('Supabase error fetching opportunities:', error);
      return jsonError('Failed to fetch opportunities.', 500);
    }

    return jsonSuccess(data ?? []);
  } catch (error) {
    console.error('Unexpected error fetching opportunities:', error);
    return jsonError('Internal server error.', 500);
  }
}
