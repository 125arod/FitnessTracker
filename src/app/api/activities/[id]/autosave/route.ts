import { autosaveActivity } from "@/lib/actions";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await request.json();
  const formData = new FormData();

  for (const [key, value] of Object.entries(body)) {
    formData.set(key, value === null || value === undefined ? "" : String(value));
  }
  formData.set("id", id);

  await autosaveActivity(formData);

  return Response.json({ status: "saved", savedAt: new Date().toISOString() });
}
