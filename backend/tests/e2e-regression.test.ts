import { describe, it, expect, beforeAll } from 'vitest';

const BASE_URL = process.env.API_TEST_URL || 'http://localhost:5005';

async function req(path: string, options: RequestInit & { token?: string } = {}) {
  const { token, ...init } = options;
  const headers: Record<string, string> = {
    ...(init.body && typeof init.body === 'string' ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...((init.headers as Record<string, string>) || {}),
  };
  const res = await fetch(`${BASE_URL}${path}`, { ...init, headers });
  const contentType = res.headers.get('content-type') || '';
  const body = contentType.includes('application/json') ? await res.json() : await res.text();
  return { status: res.status, headers: res.headers, body };
}

describe('CDIP API E2E & Regression Suite', () => {
  const tokens: Record<string, string> = {};
  const refreshTokens: Record<string, string> = {};
  const users: Record<string, any> = {};
  let diningHallId = '';
  let mealId = '';
  let createdComplaintId = '';

  beforeAll(async () => {
    const creds = [
      ['SUPER_ADMIN', 'superadmin@cdip.io', 'SuperAdmin@123'],
      ['COLLEGE_ADMIN', 'admin@demo.edu', 'Admin@123'],
      ['WARDEN', 'warden@demo.edu', 'Warden@123'],
      ['MESS_OPERATOR', 'operator@demo.edu', 'Operator@123'],
      ['STUDENT', 'student@demo.edu', 'Student@123'],
    ];

    for (const [role, email, password] of creds) {
      const res = await req('/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      expect(res.status, `Login failed for ${role}: ${JSON.stringify(res.body)}`).toBe(200);
      tokens[role] = res.body.data.accessToken;
      refreshTokens[role] = res.body.data.refreshToken;
      users[role] = res.body.data.user;
    }
  }, 60000);

  describe('1. Health & Observability Endpoints', () => {
    it('GET /health and /health/liveness return 200', async () => {
      const h1 = await req('/health');
      expect(h1.status).toBe(200);
      expect(h1.body.status).toBe('ok');

      const h2 = await req('/health/liveness');
      expect(h2.status).toBe(200);
      expect(h2.body.status).toBe('ok');
    });

    it('GET /health/readiness verifies DB connectivity', async () => {
      const res = await req('/health/readiness');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ready');
      expect(res.body.database).toBe('connected');
    });

    it('GET /api-docs returns Swagger UI HTML', async () => {
      const res = await req('/api-docs/');
      expect(res.status).toBe(200);
      expect(String(res.body)).toContain('Swagger UI');
    });
  });

  describe('2. Authentication & Session Security', () => {
    it('rejects invalid credentials with 401', async () => {
      const res = await req('/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: 'student@demo.edu', password: 'WrongPassword123' }),
      });
      expect(res.status).toBe(401);
    });

    it('GET /auth/me returns full profile for authenticated student', async () => {
      const res = await req('/api/v1/auth/me', { token: tokens.STUDENT });
      expect(res.status).toBe(200);
      expect(res.body.data.email).toBe('student@demo.edu');
      expect(res.body.data.student).toBeDefined();
      expect(res.body.data.student.rollNumber).toBe('CS2024001');
    });

    it('GET /auth/me rejects missing/invalid token with 401', async () => {
      const res = await req('/api/v1/auth/me');
      expect(res.status).toBe(401);
      const res2 = await req('/api/v1/auth/me', { token: 'invalid.jwt.token' });
      expect(res2.status).toBe(401);
    });

    it('POST /auth/refresh rotates refresh token and blocks replay', async () => {
      const oldRefresh = refreshTokens.STUDENT;
      const res = await req('/api/v1/auth/refresh', {
        method: 'POST',
        body: JSON.stringify({ refreshToken: oldRefresh }),
      });
      expect(res.status).toBe(200);
      expect(res.body.data.accessToken).toBeDefined();
      tokens.STUDENT = res.body.data.accessToken;
      refreshTokens.STUDENT = res.body.data.refreshToken;

      const replay = await req('/api/v1/auth/refresh', {
        method: 'POST',
        body: JSON.stringify({ refreshToken: oldRefresh }),
      });
      expect(replay.status).toBe(401);
    });

    it('POST /auth/forgot-password always responds 200 without leaking user existence', async () => {
      const res = await req('/api/v1/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: 'nonexistent-user-xyz@demo.edu' }),
      });
      expect(res.status).toBe(200);
    });
  });

  describe('3. RBAC & Multi-Tenant Guards', () => {
    it('blocks STUDENT from admin/staff endpoints (403)', async () => {
      const checks = [
        req('/api/v1/colleges', { token: tokens.STUDENT }),
        req('/api/v1/students', { token: tokens.STUDENT }),
        req('/api/v1/audit-logs', { token: tokens.STUDENT }),
        req('/api/v1/subscription/usage', { token: tokens.STUDENT }),
        req('/api/v1/analytics/demand', { token: tokens.STUDENT }),
        req('/api/v1/attendance/stats', { token: tokens.STUDENT }),
      ];
      const results = await Promise.all(checks);
      results.forEach((r) => expect(r.status).toBe(403));
    });

    it('blocks WARDEN from QR pass token generation (403)', async () => {
      const res = await req('/api/v1/attendance/qr-token', { token: tokens.WARDEN });
      expect(res.status).toBe(403);
    });

    it('SUPER_ADMIN can list colleges, COLLEGE_ADMIN can view subscription usage', async () => {
      const col = await req('/api/v1/colleges', { token: tokens.SUPER_ADMIN });
      expect(col.status).toBe(200);
      expect(Array.isArray(col.body.data)).toBe(true);

      const sub = await req('/api/v1/subscription/usage', { token: tokens.COLLEGE_ADMIN });
      expect(sub.status).toBe(200);
      expect(sub.body.data.plan).toBeDefined();
    });
  });

  describe('4. Hostels, Dining Halls & Menus', () => {
    it('GET /hostels returns demo hostel', async () => {
      const res = await req('/api/v1/hostels', { token: tokens.COLLEGE_ADMIN });
      expect(res.status).toBe(200);
      expect(res.body.data.length).toBeGreaterThan(0);
    });

    it('GET /dining-halls/me returns assigned dining hall', async () => {
      const res = await req('/api/v1/dining-halls/me', { token: tokens.STUDENT });
      expect(res.status).toBe(200);
      expect(res.body.data.id).toBeDefined();
      diningHallId = res.body.data.id;
    });

    it('GET /menus returns menu or creates today menu if absent', async () => {
      const today = new Date().toISOString().split('T')[0];
      let res = await req(`/api/v1/menus?diningHallId=${diningHallId}&date=${today}`, { token: tokens.STUDENT });
      if (res.status === 404) {
        const created = await req('/api/v1/menus', {
          method: 'POST',
          token: tokens.MESS_OPERATOR,
          body: JSON.stringify({ diningHallId, menuDate: today }),
        });
        expect([200, 201]).toContain(created.status);
        res = await req(`/api/v1/menus?diningHallId=${diningHallId}&date=${today}`, { token: tokens.STUDENT });
      }
      expect(res.status).toBe(200);
      expect(res.body.data.meals.length).toBeGreaterThan(0);
      mealId = res.body.data.meals[0].id;
    });

    it('GET /ratings/meal/:mealId returns meal rating breakdown', async () => {
      const res = await req(`/api/v1/ratings/meal/${mealId}`, { token: tokens.STUDENT });
      expect(res.status).toBe(200);
      expect(res.body.data).toHaveProperty('average');
      expect(res.body.data).toHaveProperty('count');
    });
  });

  describe('5. Complaints, Auto-Categorization & XSS Sanitization', () => {
    it('POST /complaints strips script XSS tags and auto-categorizes', async () => {
      const res = await req('/api/v1/complaints', {
        method: 'POST',
        token: tokens.STUDENT,
        body: JSON.stringify({
          title: 'Regression Test <script>alert(1)</script>Cold Soup',
          description: 'The soup served at lunch was lukewarm and cold today',
        }),
      });
      expect(res.status).toBe(201);
      expect(res.body.data.title).not.toContain('<script>');
      expect(res.body.data.category).toBe('COLD_FOOD');
      createdComplaintId = res.body.data.id;
    });

    it('GET /complaints supports pagination', async () => {
      const res = await req('/api/v1/complaints?page=1&limit=5', { token: tokens.WARDEN });
      expect(res.status).toBe(200);
      expect(res.body.meta.limit).toBe(5);
    });

    it('PATCH /complaints/:id resolves complaint as WARDEN', async () => {
      const res = await req(`/api/v1/complaints/${createdComplaintId}`, {
        method: 'PATCH',
        token: tokens.WARDEN,
        body: JSON.stringify({ status: 'RESOLVED', response: 'Verified and fixed' }),
      });
      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('RESOLVED');
    });
  });

  describe('6. Digital QR Meal Pass & Attendance Scanning', () => {
    let qrToken = '';

    it('GET /attendance/qr-token issues valid meal pass for STUDENT', async () => {
      const res = await req('/api/v1/attendance/qr-token?mealType=LUNCH', { token: tokens.STUDENT });
      expect(res.status).toBe(200);
      expect(res.body.token).toBeDefined();
      expect(res.body.student.rollNumber).toBe('CS2024001');
      qrToken = res.body.token;
    });

    it('POST /attendance/scan verifies QR token as MESS_OPERATOR', async () => {
      const res = await req('/api/v1/attendance/scan', {
        method: 'POST',
        token: tokens.MESS_OPERATOR,
        body: JSON.stringify({ token: qrToken, mealType: 'LUNCH' }),
      });
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.student.rollNumber).toBe('CS2024001');
    });

    it('POST /attendance/scan rejects tampered QR token with 400', async () => {
      const res = await req('/api/v1/attendance/scan', {
        method: 'POST',
        token: tokens.MESS_OPERATOR,
        body: JSON.stringify({ token: qrToken + 'tamper', mealType: 'LUNCH' }),
      });
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('GET /attendance/stats returns today meal counts', async () => {
      const res = await req('/api/v1/attendance/stats', { token: tokens.MESS_OPERATOR });
      expect(res.status).toBe(200);
      expect(res.body.totalStudents).toBeGreaterThan(0);
      expect(res.body.statsByMeal.LUNCH.attended).toBeGreaterThanOrEqual(1);
    });
  });

  describe('7. Engagement, Analytics, Search, Audit & Reports', () => {
    it('GET /announcements, /polls, /suggestions, /notifications return 200', async () => {
      const [ann, polls, sug, notif, unread] = await Promise.all([
        req('/api/v1/announcements', { token: tokens.STUDENT }),
        req('/api/v1/polls', { token: tokens.STUDENT }),
        req('/api/v1/suggestions', { token: tokens.STUDENT }),
        req('/api/v1/notifications', { token: tokens.STUDENT }),
        req('/api/v1/notifications/unread-count', { token: tokens.STUDENT }),
      ]);
      expect(ann.status).toBe(200);
      expect(polls.status).toBe(200);
      expect(sug.status).toBe(200);
      expect(notif.status).toBe(200);
      expect(unread.status).toBe(200);
    });

    it('GET /analytics/dashboard works for all roles', async () => {
      const adminDash = await req('/api/v1/analytics/dashboard', { token: tokens.COLLEGE_ADMIN });
      const superDash = await req('/api/v1/analytics/dashboard', { token: tokens.SUPER_ADMIN });
      const stuDash = await req('/api/v1/analytics/dashboard', { token: tokens.STUDENT });
      expect(adminDash.status).toBe(200);
      expect(superDash.status).toBe(200);
      expect(stuDash.status).toBe(200);
    });

    it('GET /search finds matching records with pagination', async () => {
      const res = await req('/api/v1/search?q=Amit&page=1&limit=10', { token: tokens.COLLEGE_ADMIN });
      expect(res.status).toBe(200);
      expect(res.body.data.students.length).toBeGreaterThan(0);
    });

    it('POST /reports/generate returns valid CSV payload', async () => {
      const res = await req('/api/v1/reports/generate', {
        method: 'POST',
        token: tokens.COLLEGE_ADMIN,
        body: JSON.stringify({ type: 'WEEKLY', format: 'CSV' }),
      });
      expect(res.status).toBe(200);
      expect(String(res.body)).toContain('CDIP Report');
    });

    it('GET /audit-logs returns logs for COLLEGE_ADMIN and SUPER_ADMIN', async () => {
      const [cLogs, sLogs] = await Promise.all([
        req('/api/v1/audit-logs', { token: tokens.COLLEGE_ADMIN }),
        req('/api/v1/audit-logs', { token: tokens.SUPER_ADMIN }),
      ]);
      expect(cLogs.status).toBe(200);
      expect(sLogs.status).toBe(200);
    });
  });

  describe('8. Bug & Edge-Case Probes', () => {
    it('PROBE: MESS_OPERATOR calling GET /analytics/contractor/:id/scorecard', async () => {
      const me = await req('/api/v1/auth/me', { token: tokens.MESS_OPERATOR });
      const contractorId = me.body.data?.contractor?.id;
      expect(contractorId).toBeDefined();
      const scorecard = await req(`/api/v1/analytics/contractor/${contractorId}/scorecard`, {
        token: tokens.MESS_OPERATOR,
      });
      expect(scorecard.status).toBe(200);
    });

    it('PROBE: GET /dining-halls/me includes contractor relation for scorecard fallback', async () => {
      const res = await req('/api/v1/dining-halls/me', { token: tokens.COLLEGE_ADMIN });
      expect(res.status).toBe(200);
      expect(res.body.data.contractor).toBeDefined();
    });

    it('PROBE: SUPER_ADMIN calling GET /dining-halls (requireCollege with null collegeId)', async () => {
      const res = await req('/api/v1/dining-halls', { token: tokens.SUPER_ADMIN });
      expect(res.status).toBe(200);
    });

    it('PROBE: POST /reports/generate with format=PDF returns PDF content-type', async () => {
      const res = await req('/api/v1/reports/generate', {
        method: 'POST',
        token: tokens.COLLEGE_ADMIN,
        body: JSON.stringify({ type: 'WEEKLY', format: 'PDF' }),
      });
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toContain('application/pdf');
    });

    it('PROBE: POST /reports/generate with format=EXCEL returns XLSX content-type', async () => {
      const res = await req('/api/v1/reports/generate', {
        method: 'POST',
        token: tokens.COLLEGE_ADMIN,
        body: JSON.stringify({ type: 'WEEKLY', format: 'EXCEL' }),
      });
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toContain('spreadsheetml.sheet');
    });

    it('PROBE: GET /students returns student profile relation (rollNumber & hostel)', async () => {
      const res = await req('/api/v1/students', { token: tokens.COLLEGE_ADMIN });
      expect(res.status).toBe(200);
      expect(res.body.data[0].student).toBeDefined();
      expect(res.body.data[0].student.rollNumber).toBeDefined();
    });

    it('PROBE: GET /meal-skips returns list for STUDENT and WARDEN', async () => {
      const [stuRes, warRes] = await Promise.all([
        req('/api/v1/meal-skips', { token: tokens.STUDENT }),
        req('/api/v1/meal-skips', { token: tokens.WARDEN }),
      ]);
      expect(stuRes.status).toBe(200);
      expect(warRes.status).toBe(200);
    });

    it('PROBE: POST /colleges/onboard rejects weak password with 400', async () => {
      const res = await req('/api/v1/colleges/onboard', {
        method: 'POST',
        token: tokens.SUPER_ADMIN,
        body: JSON.stringify({
          name: 'Weak Pass Test College',
          adminEmail: 'weak@test.edu',
          adminPassword: '123',
          adminFirstName: 'A',
          adminLastName: 'B',
          hostelName: 'Hostel 1',
          hostelCode: 'H1',
        }),
      });
      expect(res.status).toBe(400);
    });

    it('PROBE: Duplicate suggestion upvote is blocked with 409', async () => {
      const list = await req('/api/v1/suggestions', { token: tokens.STUDENT });
      if (list.body.data?.length > 0) {
        const sid = list.body.data[0].id;
        await req(`/api/v1/suggestions/${sid}/upvote`, { method: 'POST', token: tokens.STUDENT });
        const second = await req(`/api/v1/suggestions/${sid}/upvote`, { method: 'POST', token: tokens.STUDENT });
        expect(second.status).toBe(409);
      }
    });
  });

  describe('9. Validation & Tenant-Isolation Hardening', () => {
    it('GET /menus without date or diningHallId returns 400', async () => {
      const res = await req('/api/v1/menus', { token: tokens.STUDENT });
      expect(res.status).toBe(400);
    });

    it('GET /ratings/meal/:mealId rejects non-UUID mealId with 400', async () => {
      const res = await req('/api/v1/ratings/meal/not-a-uuid', { token: tokens.STUDENT });
      expect(res.status).toBe(400);
    });

    it('PATCH /colleges/:id rejects empty or invalid body with 400', async () => {
      const cols = await req('/api/v1/colleges', { token: tokens.SUPER_ADMIN });
      const cid = cols.body.data[0].id;
      const [emptyRes, badUrlRes] = await Promise.all([
        req(`/api/v1/colleges/${cid}`, { method: 'PATCH', token: tokens.SUPER_ADMIN, body: JSON.stringify({}) }),
        req(`/api/v1/colleges/${cid}`, { method: 'PATCH', token: tokens.SUPER_ADMIN, body: JSON.stringify({ website: 'invalid-url' }) }),
      ]);
      expect(emptyRes.status).toBe(400);
      expect(badUrlRes.status).toBe(400);
    });

    it('PATCH /meal-skips/:id rejects invalid status with 400', async () => {
      const res = await req('/api/v1/meal-skips/550e8400-e29b-41d4-a716-446655440000', {
        method: 'PATCH',
        token: tokens.WARDEN,
        body: JSON.stringify({ status: 'INVALID_STATUS' }),
      });
      expect(res.status).toBe(400);
    });

    it('GET /hostels/:id succeeds for same college and blocks cross-tenant hostel with 403 if present', async () => {
      const ownHostels = await req('/api/v1/hostels', { token: tokens.STUDENT });
      expect(ownHostels.status).toBe(200);
      const ownId = ownHostels.body.data[0].id;
      const ownDetail = await req(`/api/v1/hostels/${ownId}`, { token: tokens.STUDENT });
      expect(ownDetail.status).toBe(200);

      const allHostels = await req('/api/v1/hostels?limit=50', { token: tokens.SUPER_ADMIN });
      const otherHostel = (allHostels.body.data || []).find((h: any) => h.collegeId !== users.STUDENT.collegeId);
      if (otherHostel) {
        const forbidden = await req(`/api/v1/hostels/${otherHostel.id}`, { token: tokens.STUDENT });
        expect(forbidden.status).toBe(403);
      }
    });

    it('POST /polls/:id/vote rejects mismatched optionId UUID with 400', async () => {
      const polls = await req('/api/v1/polls', { token: tokens.STUDENT });
      if (polls.body.data?.length > 0) {
        const pollId = polls.body.data[0].id;
        const res = await req(`/api/v1/polls/${pollId}/vote`, {
          method: 'POST',
          token: tokens.STUDENT,
          body: JSON.stringify({ optionId: '550e8400-e29b-41d4-a716-446655440000' }),
        });
        expect(res.status).toBe(400);
      }
    });

    it('POST /students rejects unknown or foreign hostelId with 403/404', async () => {
      const res = await req('/api/v1/students', {
        method: 'POST',
        token: tokens.COLLEGE_ADMIN,
        body: JSON.stringify({
          email: `nonexistent.hostel.${Date.now()}@demo.edu`,
          password: 'Password@123',
          firstName: 'Test',
          lastName: 'Student',
          hostelId: '550e8400-e29b-41d4-a716-446655440000',
          rollNumber: 'TEST999',
        }),
      });
      expect([403, 404]).toContain(res.status);
    });
  });
});
