import { handle, json, readBody } from "@/lib/api";
import { envelope } from "@/lib/validation";
import { login, toUserDto } from "@/lib/services/users";

export async function POST(request: Request) {
  return handle(async () => {
    const user = await login(envelope(await readBody(request), "user"));
    return json({ user: await toUserDto(user) });
  });
}
