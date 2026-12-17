import type { NextRequest } from "next/server";
import { api, json, readJson, requireUser } from "@/lib/api";
import { toUserDto, updateUser } from "@/lib/users";

export function GET(request: NextRequest) {
  return api(async () => {
    const { user, token } = await requireUser(request);
    return json({ user: await toUserDto(user, token) });
  });
}

export function PUT(request: NextRequest) {
  return api(async () => {
    const { user } = await requireUser(request);
    const updated = await updateUser(user.id, await readJson(request));
    return json({ user: await toUserDto(updated) });
  });
}
