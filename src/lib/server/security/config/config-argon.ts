import { randomUUID } from "node:crypto";
import { isE2EFastCrypto } from "@/lib/shared/e2e-crypto";
import * as argon2 from "argon2";

const FAST_CRYPTO = isE2EFastCrypto();
const ARGON2_MEMORY_COST =
  Number(process.env.ARGON2_MEMORY_COST) || (FAST_CRYPTO ? 2 ** 12 : 2 ** 16);
const ARGON2_TIME_COST =
  Number(process.env.ARGON2_TIME_COST) || (FAST_CRYPTO ? 1 : 3);
const ARGON2_PARALLELISM = Number(process.env.ARGON2_PARALLELISM) || 1;

async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: ARGON2_MEMORY_COST,
    timeCost: ARGON2_TIME_COST,
    parallelism: ARGON2_PARALLELISM
  });
}

async function verifyPassword(
  password: string,
  hashedPassword: string
): Promise<boolean> {
  try {
    return await argon2.verify(hashedPassword, password);
  } catch {
    return false;
  }
}

let dummyPasswordHashPromise: Promise<string> | null = null;

function getDummyPasswordHash(): Promise<string> {
  if (!dummyPasswordHashPromise) {
    dummyPasswordHashPromise = hashPassword(randomUUID());
  }
  return dummyPasswordHashPromise;
}

export { getDummyPasswordHash, hashPassword, verifyPassword };
