import { getDatabase } from "@netlify/database";

const db = getDatabase();
const STATE_ID = "default-dashboard";

export default async (request) => {
  if (request.method === "GET") {
    const rows = await db.sql`
      SELECT payload
      FROM dashboard_state
      WHERE id = ${STATE_ID}
      LIMIT 1
    `;
    return Response.json(rows[0]?.payload || {});
  }

  if (request.method === "PUT") {
    const payload = await request.json();
    await db.sql`
      INSERT INTO dashboard_state (id, payload, updated_at)
      VALUES (${STATE_ID}, ${JSON.stringify(payload)}::jsonb, now())
      ON CONFLICT (id)
      DO UPDATE SET payload = EXCLUDED.payload, updated_at = now()
    `;
    return Response.json({ ok: true });
  }

  return new Response("Method not allowed", { status: 405 });
};
