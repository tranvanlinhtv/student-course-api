const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');

process.env.DB_CLIENT = 'sqlite';
process.env.SQLITE_PATH = ':memory:';

const app = require('../src/app');
const { initDb, closeDb } = require('../src/config/db');

let server;
let baseUrl;
let studentAId;
let studentBId;
let course1Id;
let course2Id;
let enrollmentId;

describe('Student & Course Management REST API', () => {
  before(async () => {
    await initDb();
    await new Promise((resolve) => {
      server = app.listen(0, () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) await new Promise((resolve) => server.close(resolve));
    await closeDb();
  });

  it('POST & GET /api/students support CRUD, duplicate check, search & pagination', async () => {
    const res1 = await fetch(`${baseUrl}/api/students`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentCode: 'SV001',
        fullName: 'Tran Van Linh',
        email: 'linh@eaut.edu.vn',
        major: 'CNTT',
      }),
    });
    assert.equal(res1.status, 201);
    studentAId = (await res1.json()).data.id;

    // Duplicate studentCode -> 409
    const dupRes = await fetch(`${baseUrl}/api/students`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentCode: 'SV001',
        fullName: 'Other Name',
        email: 'other@eaut.edu.vn',
      }),
    });
    assert.equal(dupRes.status, 409);

    const res2 = await fetch(`${baseUrl}/api/students`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentCode: 'SV002',
        fullName: 'Nguyen Minh Anh',
        email: 'anh@eaut.edu.vn',
        major: 'KTPM',
      }),
    });
    assert.equal(res2.status, 201);
    studentBId = (await res2.json()).data.id;

    // Search + pagination
    const searchRes = await fetch(`${baseUrl}/api/students?q=Linh&page=1&limit=5`);
    assert.equal(searchRes.status, 200);
    const searchBody = await searchRes.json();
    assert.equal(searchBody.data.length, 1);
    assert.equal(searchBody.data[0].student_code, 'SV001');
  });

  it('POST /api/courses creates courses with capacity constraint', async () => {
    const c1 = await fetch(`${baseUrl}/api/courses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        courseCode: 'IT301',
        title: 'Database Systems',
        credits: 3,
        instructor: 'Dr. Hung',
        maxStudents: 1, // Cố tình đặt = 1 để test giới hạn sĩ số
      }),
    });
    assert.equal(c1.status, 201);
    course1Id = (await c1.json()).data.id;

    const c2 = await fetch(`${baseUrl}/api/courses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        courseCode: 'IT302',
        title: 'Node.js Backend',
        credits: 3,
        instructor: 'Mr. Tuan',
        maxStudents: 30,
      }),
    });
    assert.equal(c2.status, 201);
    course2Id = (await c2.json()).data.id;
  });

  it('POST /api/enrollments enforces N-N uniqueness and max_students capacity', async () => {
    // Student A enrolls in Course 1 -> 201
    const en1 = await fetch(`${baseUrl}/api/enrollments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ studentId: studentAId, courseId: course1Id }),
    });
    assert.equal(en1.status, 201);
    enrollmentId = (await en1.json()).data.id;

    // Student A enrolls in Course 1 again -> 409 Conflict
    const dupEn = await fetch(`${baseUrl}/api/enrollments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ studentId: studentAId, courseId: course1Id }),
    });
    assert.equal(dupEn.status, 409);

    // Student B tries Course 1 (max_students = 1) -> 400 Full
    const fullEn = await fetch(`${baseUrl}/api/enrollments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ studentId: studentBId, courseId: course1Id }),
    });
    assert.equal(fullEn.status, 400);
  });

  it('PUT /api/enrollments/:id updates grade & GET /api/stats/courses uses LEFT JOIN', async () => {
    const updRes = await fetch(`${baseUrl}/api/enrollments/${enrollmentId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ grade: 9.0, status: 'completed' }),
    });
    assert.equal(updRes.status, 200);

    // Verify INNER JOIN on GET /api/students/:id
    const detailRes = await fetch(`${baseUrl}/api/students/${studentAId}`);
    assert.equal(detailRes.status, 200);
    const detailBody = await detailRes.json();
    assert.equal(detailBody.data.courses.length, 1);
    assert.equal(detailBody.data.courses[0].course_code, 'IT301');

    // Verify LEFT JOIN + GROUP BY includes course2 with 0 students!
    const statsRes = await fetch(`${baseUrl}/api/stats/courses`);
    assert.equal(statsRes.status, 200);
    const statsBody = await statsRes.json();
    assert.equal(statsBody.data.length, 2);

    const stat1 = statsBody.data.find((c) => c.id === course1Id);
    const stat2 = statsBody.data.find((c) => c.id === course2Id);
    assert.equal(stat1.student_count, 1);
    assert.equal(stat1.fill_rate, 100);
    assert.equal(stat1.avg_grade, 9);
    assert.equal(stat2.student_count, 0);
  });
});
