import { handle, json, readBody, requireUserId } from "@/lib/api";
import { envelope } from "@/lib/validation";
import { getUserById, toUserDto, updateUser } from "@/lib/services/users";

export async function GET(request: Request) {
  return handle(async () => {
    const user = await getUserById(await requireUserId(request));
    return json({ user: await toUserDto(user) });
  });
}

export async function PUT(request: Request) {
  return handle(async () => {
    const id = await requireUserId(request);
    const user = await updateUser(id, envelope(await readBody(request), "user"));
    return json({ user: await toUserDto(user) });
  });
}
