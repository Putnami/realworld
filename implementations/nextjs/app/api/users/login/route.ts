import type { NextRequest } from "next/server";
import { api, json, readJson } from "@/lib/api";
import { login, toUserDto } from "@/lib/users";

export function POST(request: NextRequest) {
  return api(async () => {
    const { user, token } = await login(await readJson(request));
    return json({ user: await toUserDto(user, token) });
  });
}
