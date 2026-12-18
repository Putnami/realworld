import { handle, json, readBody } from "@/lib/api";
import { envelope } from "@/lib/validation";
import { register, toUserDto } from "@/lib/services/users";

export async function POST(request: Request) {
  return handle(async () => {
    const user = await register(envelope(await readBody(request), "user"));
    return json({ user: await toUserDto(user) }, 201);
  });
}
