import { createHash, randomBytes } from 'node:crypto';

function hashMailToken(raw: string): string {
    return createHash('sha256').update(raw, 'utf8').digest('hex');
}

function generateMailToken(): { raw: string; hash: string } {
    const raw = randomBytes(32).toString('base64url');
    return { raw, hash: hashMailToken(raw) };
}

export { generateMailToken, hashMailToken };
