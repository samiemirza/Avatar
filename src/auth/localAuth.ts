export interface AuthSession {
  token: string;
  user: {
    id: string;
    name: string;
    email: string;
  };
}

interface StoredUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: string;
}

interface JwtPayload {
  sub: string;
  name: string;
  email: string;
  iat: number;
  exp: number;
}

const TOKEN_KEY = "organ-selector.jwt";
const USERS_KEY = "organ-selector.users";
const TOKEN_TTL_SECONDS = 60 * 60 * 12;
const JWT_SECRET = "organ-selector-local-jwt-secret-v1";

const encoder = new TextEncoder();

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function getStoredUsers(): StoredUser[] {
  const raw = localStorage.getItem(USERS_KEY);
  if (!raw) {
    return [];
  }

  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function setStoredUsers(users: StoredUser[]) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

function base64UrlEncode(bytes: Uint8Array) {
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });

  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlEncodeJson(value: unknown) {
  return base64UrlEncode(encoder.encode(JSON.stringify(value)));
}

function base64UrlDecodeJson<T>(value: string): T | null {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(
    Math.ceil(value.length / 4) * 4,
    "=",
  );

  try {
    const bytes = Uint8Array.from(atob(padded), (char) => char.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes)) as T;
  } catch {
    return null;
  }
}

async function sha256(value: string) {
  const hash = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return base64UrlEncode(new Uint8Array(hash));
}

async function signJwtInput(input: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(JWT_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(input));
  return base64UrlEncode(new Uint8Array(signature));
}

async function createJwt(user: StoredUser) {
  const issuedAt = Math.floor(Date.now() / 1000);
  const header = base64UrlEncodeJson({ alg: "HS256", typ: "JWT" });
  const payload = base64UrlEncodeJson({
    sub: user.id,
    name: user.name,
    email: user.email,
    iat: issuedAt,
    exp: issuedAt + TOKEN_TTL_SECONDS,
  });
  const signature = await signJwtInput(`${header}.${payload}`);
  return `${header}.${payload}.${signature}`;
}

async function verifyJwt(token: string): Promise<JwtPayload | null> {
  const [header, payload, signature] = token.split(".");
  if (!header || !payload || !signature) {
    return null;
  }

  const expectedSignature = await signJwtInput(`${header}.${payload}`);
  if (signature !== expectedSignature) {
    return null;
  }

  const decodedPayload = base64UrlDecodeJson<JwtPayload>(payload);
  if (!decodedPayload || decodedPayload.exp <= Math.floor(Date.now() / 1000)) {
    return null;
  }

  return decodedPayload;
}

function makeSession(token: string, payload: JwtPayload): AuthSession {
  return {
    token,
    user: {
      id: payload.sub,
      name: payload.name,
      email: payload.email,
    },
  };
}

async function createSession(user: StoredUser): Promise<AuthSession> {
  const token = await createJwt(user);
  localStorage.setItem(TOKEN_KEY, token);
  const payload = await verifyJwt(token);
  if (!payload) {
    throw new Error("Unable to create a valid session.");
  }
  return makeSession(token, payload);
}

export async function getStoredSession(): Promise<AuthSession | null> {
  const token = localStorage.getItem(TOKEN_KEY);
  if (!token) {
    return null;
  }

  const payload = await verifyJwt(token);
  if (!payload) {
    localStorage.removeItem(TOKEN_KEY);
    return null;
  }

  return makeSession(token, payload);
}

export async function signUp(name: string, email: string, password: string): Promise<AuthSession> {
  const normalizedEmail = normalizeEmail(email);
  const users = getStoredUsers();

  if (users.some((user) => user.email === normalizedEmail)) {
    throw new Error("An account already exists for this email.");
  }

  const user: StoredUser = {
    id: crypto.randomUUID(),
    name: name.trim(),
    email: normalizedEmail,
    passwordHash: await sha256(`${normalizedEmail}:${password}`),
    createdAt: new Date().toISOString(),
  };

  setStoredUsers([...users, user]);
  return createSession(user);
}

export async function login(email: string, password: string): Promise<AuthSession> {
  const normalizedEmail = normalizeEmail(email);
  const users = getStoredUsers();
  const user = users.find((candidate) => candidate.email === normalizedEmail);

  if (!user) {
    throw new Error("No account was found for this email.");
  }

  const passwordHash = await sha256(`${normalizedEmail}:${password}`);
  if (passwordHash !== user.passwordHash) {
    throw new Error("The password does not match this account.");
  }

  return createSession(user);
}

export function logout() {
  localStorage.removeItem(TOKEN_KEY);
}
