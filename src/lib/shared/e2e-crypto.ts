function isVercelDeployment(): boolean {
  return process.env.VERCEL === "1";
}

export function assertFastCryptoAllowed(): void {
  if (process.env.NEXT_PUBLIC_E2E_FAST_CRYPTO === "1" && isVercelDeployment()) {
    throw new Error(
      "NEXT_PUBLIC_E2E_FAST_CRYPTO must never be set on a Vercel deployment"
    );
  }
}

export function isE2EFastCrypto(): boolean {
  assertFastCryptoAllowed();
  return process.env.NEXT_PUBLIC_E2E_FAST_CRYPTO === "1";
}

const E2E_OPSLIMIT = 1;
const E2E_MEMLIMIT = 8192;
const MODERATE_OPSLIMIT = 3;
const MODERATE_MEMLIMIT = 268435456;

export function pwhashOpsLimit(): number {
  return isE2EFastCrypto() ? E2E_OPSLIMIT : MODERATE_OPSLIMIT;
}

export function pwhashMemLimit(): number {
  return isE2EFastCrypto() ? E2E_MEMLIMIT : MODERATE_MEMLIMIT;
}
