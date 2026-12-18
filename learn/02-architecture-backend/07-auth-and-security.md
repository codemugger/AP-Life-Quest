# 07 · Auth and security

> **Time:** ~3 h · **Before this:** [01 · The web and HTTP](../01-foundations/01-web-and-http.md) (cookies and the CSRF guard), [04 · Architecture overview](04-architecture-overview.md), [06 · Durable Objects and state](06-durable-objects-and-state.md) · **You'll be able to:** follow a login from password to session cookie; explain why passwords need slow hashes but session tokens don't; implement RFC 6238 TOTP yourself; map each control in this app to an OWASP Top 10 category; write a one-paragraph threat model for a model or LLM endpoint.

## Why this matters

Data scientists increasingly ship endpoints, dashboards and agents that hold sensitive data: health numbers, customer records, API keys worth real money. Most breaches aren't clever crypto attacks. They're missing ownership checks, guessable tokens, leaked secrets and unlimited retries. This app guards health data for a few people with a small set of well-known controls. Learn them once and you can review any service, including one an AI agent wrote for you.

## Concepts

### Threat model in one paragraph

**What we protect:** each person's health data, notes and pictures; the owner account; the push signing keys. **From whom:**
- strangers on the internet guessing passwords or invite codes;
- an invited member curious about someone else's characters;
- a malicious website the user visits while logged in (CSRF, clickjacking);
- someone holding a stolen database copy or a leaked log.

**Entry points:** every `/api/*` route, file uploads, backup imports, the Highway's logo fetching, push subscriptions. **Main defences:** invite-only accounts, slow password hashes, hashed session and invite tokens, lock-outs, an ownership check before any character data is touched, strict input allow-lists, security headers. Writing this paragraph *before* coding is the single most useful security habit (the OWASP Threat Modeling cheat sheet's four questions: what are we building, what can go wrong, what will we do about it, did we do a good job?).

### Authentication vs authorisation

- **Authentication** answers "who are you?": password, 2FA code, session cookie.
- **Authorisation** answers "may you do *this* to *that*?": `requireCharacter(db, user.id, cid)`, `ownerOnly(c)`.

Broken authorisation (one user reading another's object by changing an id, called IDOR or BOLA) is OWASP's **#1** risk.

### Sessions vs JWTs

| | Server-side session (this app) | JWT (signed token) |
|---|---|---|
| What the browser holds | a random 256-bit string, meaningless on its own | a signed JSON payload (`user_id`, expiry...) |
| Server check | look up `sha256(token)` in the `sessions` table | verify the signature; no database needed |
| Log out / disable a user | delete rows: instant | hard: valid until expiry, unless you add a deny-list (which needs a database again) |
| Good for | apps with a database already in the request path | service-to-service calls, third-party identity (OIDC), very high scale |

The app already queries D1 on every request, so sessions cost almost nothing and buy instant revocation ("Log out everywhere", disabling a member).

### Cookie flags

`cookieHeader()` in `worker/auth.ts` builds:

```
__Host-aplq_session=<token>; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000
```

- **`HttpOnly`:** JavaScript can't read it, so an XSS bug can't steal it.
- **`Secure`:** sent only over HTTPS (browsers treat `http://localhost` as secure, which is why dev works).
- **`SameSite=Lax`:** not sent on cross-site sub-requests (`fetch`, forms posted from other sites).
- **`__Host-` prefix:** the browser enforces `Secure`, `Path=/` and no `Domain`, so no sibling subdomain can overwrite it.
- **Sliding expiry:** `checkSession` extends the 30 days at most every 6 hours.

### Hash passwords slowly, tokens quickly

Passwords are low-entropy: people choose them, so an attacker with a stolen hash can try billions of guesses. A **slow, salted** hash (PBKDF2, scrypt, bcrypt, Argon2id) makes each guess expensive, and a per-user **salt** stops one precomputed table cracking everyone. Session tokens and invite codes are *random* (256 and ~60 bits), so there's nothing to guess. A single **fast** SHA-256 is enough to make a stolen `sessions` table useless.

An honest trade-off lives in `auth.ts`:

```ts
export const PBKDF2_ITERATIONS = 10_000; // Workers free plan: ~10 ms CPU per request
```

OWASP currently recommends **600,000** iterations for PBKDF2-HMAC-SHA256. The free plan's 10 ms CPU limit forces 10,000. The app compensates with lock-outs, a 10-character minimum and an invite-only user base, and the stored format `pbkdf2$<iterations>$<salt>$<hash>` records the count, so it could be raised later and old hashes upgraded at next login. When you see a security parameter below best practice, look for the reason and the compensating controls, and write both down.

### TOTP (two-factor codes) in five lines of maths

RFC 6238: `code = HOTP(secret, floor(unix_time / 30))`, where HOTP (RFC 4226) is HMAC-SHA1 of an 8-byte counter, then "dynamic truncation": the last nibble picks 4 bytes, which become a 31-bit number, mod 10^6. Server and phone share the secret (base32 in the QR code) and the clock, so they compute the same 6 digits. The app accepts the current step ±1 (clock drift) and stores the last used step (`totp_last`), so **each code works once**.

## Tour: where this lives in AP Life Quest

1. **Login: `app.post("/api/auth/login")` in [worker/index.ts](../../worker/index.ts).**
   ```ts
   const blocked = await loginBlocked(c.env.DB, ip(c), uname, trusted);
   if (blocked) throw new HttpError(429, blocked);
   const pw = String(b.password ?? "").slice(0, 200);
   // Always do the hashing work so timing doesn't reveal which usernames exist.
   let ok = await verifyPassword(pw, u?.password_hash ?? "pbkdf2$10000$AAAA...");
   ok = ok && !!u && !u.disabled;
   ```
   - The lock-out is checked *before* any password work.
   - A **dummy hash** for unknown users makes a wrong username take as long as a wrong password (no username enumeration), and the error message is the same for both.
   - The 2FA step uses `totpCounter` and the `step > totp_last` replay rule.
   - Every attempt is recorded with `recordAttempt`.

2. **The primitives: [worker/auth.ts](../../worker/auth.ts).**
   - `hashPassword`/`verifyPassword` use WebCrypto PBKDF2 with a 16-byte random salt, compared with `timingSafeEqual` (constant time).
   - `totpAt`/`totpCounter` implement RFC 6238.
   - `createSession` stores `sha256Hex(token)`, never the token.
   - `loginBlocked` counts failures in `login_attempts` over 15 minutes: 10 per IP (IPv6 grouped per /64 by `ipKey`), 10 per username, 40 globally. A remembered device (`__Host-aplq_device` cookie, also stored hashed) skips the username and global buckets, so a stranger can't lock you out of your own account.

3. **Invites: `createInvite`, `inviteValid` and `joinWithInvite` in [worker/accounts.ts](../../worker/accounts.ts).**
   - Codes are 12 random characters from an alphabet without 0/O/1/I.
   - They're stored as SHA-256, with only the last 4 characters kept as a hint for the admin screen.
   - They expire.
   - `joinWithInvite` creates the user and uses up the invite in **one `batch`** (a transaction), so two people can't redeem the same code.
   - `registerCharacter` checks the per-user limit inside the `INSERT` itself, so parallel requests can't exceed it. Doing check and write in one statement is the cure for race conditions.

4. **Authorisation before proxying: `app.all("/api/c/:cid/*")` and `ownedCharacter()`.**
   - `ownedCharacter` validates the id shape, then `SELECT ... WHERE id = ? AND user_id = ? AND deleted_at IS NULL`. Someone else's character gives **404, not 403**, so its existence isn't confirmed.
   - The proxy then forwards only allow-listed headers and sets `x-aplq-owner` itself: a **trust boundary**. The Durable Object believes those headers because a client can never inject them.

5. **CSRF and headers: the first `app.use("/api/*")` in `worker/index.ts`.**
   - Writes need `x-requested-with: aplq` and a same-origin `Origin` ([lesson 01](../01-foundations/01-web-and-http.md) explains why that defeats CSRF).
   - API responses get `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer` and `Cache-Control: no-store`.
   - Static files get their headers from [public/_headers](../../public/_headers), including the **Content-Security-Policy**:
     ```
     Content-Security-Policy: default-src 'self'; script-src 'self'; ... frame-ancestors 'none'; base-uri 'none'; object-src 'none'
     Permissions-Policy: camera=(), microphone=(self), geolocation=(), payment=(), usb=()
     ```
   - `script-src 'self'` means injected inline scripts won't run, which is a strong second line against XSS. `style-src` allows `'unsafe-inline'`, a pragmatic trade-off for React inline styles. The microphone is allowed only for this site (voice memos).
   - Why two places? `_headers` applies only to static asset responses. Anything the Worker generates must set its own headers.

6. **Uploads: `MAGIC` and `app.post("/api/media")` in [worker/game/api.ts](../../worker/game/api.ts).**
   - The declared `content-type` must be on an allow-list, and the **first bytes must match** that type (JPEG `FF D8 FF`, PNG `89 50 4E 47`...).
   - Sizes are capped. SVG is impossible: it can carry scripts.
   - On the way out, `GET /api/media/:id` adds `Content-Security-Policy: default-src 'none'` and `nosniff`, plus an `ETag` so the browser re-checks your login on every view.

7. **Outbound requests (SSRF):**
   - The Highway fetches logos only from fixed favicon services, with a 5-second timeout and a size cap (`worker/highway.ts`).
   - Push subscriptions must point at known push services (`pushEndpointOk` in `worker/webpush.ts`).
   - A server that fetches user-supplied URLs can be tricked into calling internal addresses; allow-listing hosts prevents it.

8. **Secrets:**
   - Local: `.dev.vars` (git-ignored).
   - Production: encrypted Cloudflare secrets written by `wrangler secret put` (see `setSecret` in `scripts/lib.mjs`), appearing as `env.ADMIN_PASSWORD_HASH`, `env.VAPID_PRIVATE_KEY` and so on.
   - Even the setup password is stored as a *hash*. Nothing secret lives in `wrangler.jsonc`, which is committed.

### The controls mapped to OWASP Top 10 (2025)

| Control here | OWASP Top 10:2025 | Cheat sheet |
|---|---|---|
| `requireCharacter`, `ownerOnly`, 404 for others' ids | A01 Broken Access Control | Authorization |
| `_headers` CSP, `nosniff`, `X-Frame-Options`, no stack traces in errors | A02 Security Misconfiguration | HTTP Headers, CSP |
| PBKDF2 + salt, hashed tokens, `crypto.getRandomValues` | A04 Cryptographic Failures | Password Storage |
| Bound SQL parameters, `ENTITIES` allow-list, notes stored as whitelisted JSON | A05 Injection | Input Validation |
| Invite-only, per-character budgets, write limits, threat model | A06 Insecure Design | Threat Modeling |
| Lock-outs, TOTP with replay guard, session cookies, re-auth for sensitive actions | A07 Authentication Failures | Authentication, Session Management, MFA |
| Magic-byte checks on uploads, validated backup imports | A08 Software or Data Integrity Failures | File Upload |
| `onError` logs unexpected errors server-side, returns a generic 500 | A10 Mishandling of Exceptional Conditions | Error Handling |

## Lab: implement TOTP in Python and cross-check it with the app's JavaScript (~40 min)

**Goal:** write RFC 6238 TOTP from scratch in about 15 lines of standard-library Python, and prove it matches the `totp()` helper that the end-to-end tests use to log in with 2FA.

1. Work outside the repo: `New-Item -ItemType Directory -Force $HOME\aplq-labs; Set-Location $HOME\aplq-labs`.
2. Create `totp.py` with `totp(secret_b32: str, step: int | None = None, digits=6, period=30) -> str`. Hints:
   - `base64.b32decode` needs padding to a multiple of 8 characters;
   - the counter is an 8-byte big-endian integer (`struct.pack(">Q", step)`);
   - `hmac.new(key, msg, hashlib.sha1).digest()`;
   - offset = last byte `& 0x0F`; take 4 bytes, `& 0x7FFFFFFF`, then `% 10**digits` and zero-pad.
3. Check against the RFC test key `"12345678901234567890"`, base32 `GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ`. Counters 0, 1 and 2 must give **755224, 287082, 359152** (RFC 4226 Appendix D). Counter 1 is also RFC 6238's *T = 59 s* example (8-digit 94287082).
4. Cross-check with JavaScript. Create `totp-check.mjs` in the same folder. Copy into it the line `import { createHmac } from "node:crypto";` and the whole `function totp(secret, step = ...) { ... }` from the top of `tests/api-regression.mjs`, then add:
   ```js
   const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
   for (const step of [0, 1, 2, 1000, 59_000_000]) console.log(step, totp(secret, step));
   const now = Math.floor(Date.now() / 30000);
   console.log("now", now, totp(secret, now));
   ```
   Run `node totp-check.mjs`. Don't run or import the test file itself: importing it starts the whole end-to-end suite.
5. Print the same steps from Python and compare. Try a fresh secret too: `base64.b32encode(secrets.token_bytes(20)).decode()` (20 bytes is exactly 32 base32 characters, like `newTotpSecret()` in `auth.ts`).
6. Stretch: write `verify(secret, code, last_step=None, window=1)` that returns the matching step or `None`, and rejects a step `<= last_step`. That's `totpCounter` plus the login route's replay rule.

**You're done when** Python and Node print identical codes for steps 0, 1, 2, 1000, 59000000 and "now", and the first three match the RFC values.

<details><summary>Solution</summary>

```python
import base64
import hashlib
import hmac
import struct
import time


def totp(secret_b32: str, step: int | None = None, digits: int = 6, period: int = 30) -> str:
    """RFC 6238 TOTP (HMAC-SHA1): the same maths as authenticator apps and worker/auth.ts."""
    if step is None:
        step = int(time.time()) // period                          # T = floor(unix_time / 30)
    key = base64.b32decode(secret_b32.upper() + "=" * (-len(secret_b32) % 8))
    mac = hmac.new(key, struct.pack(">Q", step), hashlib.sha1).digest()
    offset = mac[-1] & 0x0F                                         # dynamic truncation
    code = struct.unpack(">I", mac[offset:offset + 4])[0] & 0x7FFFFFFF
    return str(code % 10**digits).zfill(digits)


def verify(secret_b32: str, code: str, last_step: int | None = None, window: int = 1) -> int | None:
    now = int(time.time()) // 30
    for step in range(now - window, now + window + 1):
        if hmac.compare_digest(totp(secret_b32, step), code) and (last_step is None or step > last_step):
            return step
    return None


if __name__ == "__main__":
    secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"
    for step in [0, 1, 2, 1000, 59_000_000]:
        print(step, totp(secret, step))
    now = int(time.time()) // 30
    print("now", now, totp(secret, now))
```

Both programs print `0 755224`, `1 287082`, `2 359152`, `1000 450130`, `59000000 561009`, plus the same "now" line (checked with Python 3.14 and Node 24). `hmac.compare_digest` is the Python twin of `timingSafeEqual`. The JS helper decodes base32 by building a bit string, while `auth.ts` uses bit-shifting (`base32Decode`). Different code, same bytes, which is exactly why test vectors matter.
</details>

**Optional extension: see the lock-out (~10 min, scratch server only).** With the scratch server running, open the login page, then DevTools Console:

```js
for (let i = 1; i <= 11; i++) {
  const r = await fetch("/api/auth/login", { method: "POST",
    headers: { "content-type": "application/json", "x-requested-with": "aplq" },
    body: JSON.stringify({ username: "nobody", password: "wrong-password-" + i }) });
  console.log(i, r.status, (await r.json()).error);
}
```

Expect ten `401`s, then `429` "Too many wrong attempts..." (sooner if you had other wrong attempts in the last 15 minutes). All local requests count as one IP, so **your own logins to the scratch server are now blocked for 15 minutes**, and so is `npm run test:api`. Afterwards, stop the server and recreate the scratch database (lesson 04 lab, step 2).

**Clean up:** nothing in the repo changed. Delete `$HOME\aplq-labs` when you're done, or keep it for later labs.

## Transfer it: beyond this app

- **Model and LLM endpoints:**
  - Issue API keys as random tokens and store only their hashes (like sessions and invites here).
  - Rate-limit and budget per key: OWASP's LLM Top 10 calls runaway usage *LLM10 Unbounded Consumption*.
  - Check ownership on every retrieval: a RAG system that skips `requireCharacter`'s equivalent leaks other tenants' documents (*LLM02 Sensitive Information Disclosure*).
- **Prompt injection (LLM01):** treat model output as untrusted input.
  - Render it as text, never HTML (*LLM05*), just as notes here are rendered without HTML.
  - Give agents allow-listed tools with validated arguments, not open-ended powers (*LLM06 Excessive Agency*).
- **FastAPI equivalents:**
  - Passwords: `hashlib.scrypt` or `hashlib.pbkdf2_hmac` (with OWASP-level iterations, since you're not capped at 10 ms), or Argon2id via a library.
  - Tokens: `secrets.token_urlsafe(32)`.
  - Cookies: `response.set_cookie(..., httponly=True, secure=True, samesite="lax")`.
  - Ownership: a dependency that loads the object *filtered by the current user*.
- **Secrets in the cloud:** AWS Secrets Manager, GCP Secret Manager, Azure Key Vault, or Kubernetes Secrets (ideally from a vault). The rule is the same: never in code, images, notebooks or `.env` files in git.
- **Health data and Singapore's PDPA:**
  - **Data minimisation:** send a model only what it needs.
  - **Retention limits:** this app prunes `login_attempts` after 7 days and `push_sent` after 60.
  - **Access control and breach response:** see README §15. When an LLM provider is involved, that provider becomes part of your data-protection story.

## Check your understanding

1. Why can session tokens be stored with one fast SHA-256 while passwords need PBKDF2?
2. An invited member changes the URL to `/api/c/<owner's character id>/state`. Trace what stops them, and what status they get.
3. Why does the login route hash a dummy password when the username doesn't exist?
4. A stranger sends 50 wrong passwords for the owner's username from their own network. Can the owner still log in from their phone? Why?
5. `reset-password` builds temporary passwords with `alphabet[x % alphabet.length]` from random bytes, and the alphabet has 31 characters. Is anything slightly off? Does it matter here?

<details><summary>Answers</summary>

1. A session token is 256 random bits, so there's nothing to guess and no dictionary to try: a fast hash already makes a stolen table useless. Passwords come from human memory, so attackers try likely ones, and only a slow salted hash makes each try expensive.
2. The auth middleware lets them through (they're logged in). Then `requireCharacter` runs `WHERE id = ? AND user_id = ?` with *their* id, finds nothing and throws **404** "Character not found". The Durable Object is never contacted.
3. To make "unknown user" and "wrong password" take the same time and return the same message, so response timing can't reveal which usernames exist.
4. Yes. The per-IP bucket blocks only the stranger's network. The per-username and global buckets are skipped for the owner's *remembered device* (the `__Host-aplq_device` cookie). Without that cookie (a new device), the username bucket would block them for 15 minutes.
5. Modulo bias: 256 isn't a multiple of 31, so the first 8 characters come up 9/256 of the time instead of 8/256. With 14 characters (~69 bits) and a one-time temporary password, it doesn't matter. But the clean fix is rejection sampling (discard bytes ≥ 248), which the pet chat's 4D/TOTO picks already use. Invite codes use a 32-character alphabet, so they have no bias.
</details>

## Go deeper

- [OWASP Top 10 (2025)](https://owasp.org/Top10/2025/): the shared vocabulary of web risk.
- [OWASP Top 10 for LLM Applications](https://genai.owasp.org/llm-top-10/): the same idea for LLM apps and agents.
- [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html): algorithms and iteration counts.
- [OWASP Session Management Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html): cookies, expiry and revocation.
- [OWASP Threat Modeling Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Threat_Modeling_Cheat_Sheet.html): the four-question method.
- [OWASP File Upload Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html): why magic bytes and no SVG.
- [RFC 6238 (TOTP)](https://www.rfc-editor.org/rfc/rfc6238.html) and [RFC 4226 (HOTP)](https://www.rfc-editor.org/rfc/rfc4226.html): short, readable, with test vectors.
- [NIST SP 800-63B](https://pages.nist.gov/800-63-4/sp800-63b.html): modern password and authenticator guidance.
- [MDN: Set-Cookie](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie) and [MDN: Content Security Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP): the browser side.
- [Cloudflare Workers secrets](https://developers.cloudflare.com/workers/configuration/secrets/) and [Singapore PDPC](https://www.pdpc.gov.sg/): secrets in practice; the PDPA regulator.
