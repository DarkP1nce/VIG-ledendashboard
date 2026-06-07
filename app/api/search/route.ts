import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q")?.trim() ?? "";
  if (q.length < 2) return NextResponse.json([]);

  const { data, error } = await supabase.rpc("search_stofnamen", { q, lim: 8 });
  if (error) return NextResponse.json([], { status: 500 });
  return NextResponse.json(data ?? []);
}
