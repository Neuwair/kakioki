import {
  deriveCredentialKeys,
  generateSalt,
  wrapPrivateKey
} from "@/lib/client/e2e/e2ee-key-derivation";

export type PasswordChangePayload = {
  currentAuthKey: string;
  newAuthKey: string;
  newSalt: string;
  newSecretKeyEncrypted: string;
};

export function buildPasswordChangePayload({
  privateKey,
  password,
  newPassword,
  authSalt
}: {
  privateKey: Uint8Array;
  password: string;
  newPassword: string;
  authSalt: string;
}): PasswordChangePayload {
  const currentAuthKey = deriveCredentialKeys(password, authSalt).authKey;
  const newSalt = generateSalt();
  const { authKey: newAuthKey, kek: newKek } = deriveCredentialKeys(
    newPassword,
    newSalt
  );
  const newSecretKeyEncrypted = wrapPrivateKey(privateKey, newKek);

  return {
    currentAuthKey,
    newAuthKey,
    newSalt,
    newSecretKeyEncrypted
  };
}
