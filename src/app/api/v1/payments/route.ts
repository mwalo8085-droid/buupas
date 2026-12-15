import type { NextRequest } from "next/server";

export async function POST(_request: NextRequest) {
  return new Response(
    JSON.stringify({ message: "Payments are handled via WhatsApp on the frontend." }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
}

