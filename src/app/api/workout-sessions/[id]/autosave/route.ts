import { autosaveWorkoutSession } from "@/lib/actions";
import { workoutSessionSchema } from "@/lib/validation";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await request.json();
  const parsed = workoutSessionSchema.parse(body);

  if (parsed.sessionId !== id) {
    return Response.json({ error: "Session mismatch" }, { status: 400 });
  }

  await autosaveWorkoutSession(parsed);

  return Response.json({ status: "saved", savedAt: new Date().toISOString() });
}
