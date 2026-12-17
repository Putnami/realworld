/** Hashes and checks passwords with Bun's argon2id; private to the identity module. */
export class PasswordHasher {
  hash(password: string): Promise<string> {
    return Bun.password.hash(password);
  }

  verify(password: string, hash: string): Promise<boolean> {
    return Bun.password.verify(password, hash);
  }
}
