import { createRemoteJWKSet, jwtVerify } from 'jose';

/**
 * Firebase Auth firma los ID tokens con estas llaves públicas. Verificar la
 * firma en el Worker evita confiar en headers enviados por el cliente.
 * Docs: https://firebase.google.com/docs/auth/admin/verify-id-tokens
 */
const JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

const jwks = createRemoteJWKSet(new URL(JWKS_URL));

export interface VerifiedUser {
  uid: string;
  email?: string;
}

export async function verifyFirebaseToken(
  token: string,
  projectId: string
): Promise<VerifiedUser | null> {
  try {
    const { payload } = await jwtVerify(token, jwks, {
      issuer: `https://securetoken.google.com/${projectId}`,
      audience: projectId,
      algorithms: ['RS256'],
    });

    const uid =
      typeof payload.sub === 'string'
        ? payload.sub
        : typeof payload.user_id === 'string'
          ? payload.user_id
          : null;

    if (!uid) return null;

    return {
      uid,
      email: typeof payload.email === 'string' ? payload.email : undefined,
    };
  } catch {
    return null;
  }
}
