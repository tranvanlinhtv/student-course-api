require('dotenv').config({ override: true });
const mysql = require('mysql2/promise');

const SAMPLE_STUDENTS = [
  ['SV2023001', 'Trần Văn Linh', 'linh.tv@eaut.edu.vn', 'Công nghệ Thông tin', 2023],
  ['SV2023002', 'Nguyễn Minh Anh', 'anh.nm@eaut.edu.vn', 'Công nghệ Thông tin', 2023],
  ['SV2023003', 'Lê Hoàng Nam', 'nam.lh@eaut.edu.vn', 'Kỹ thuật Phần mềm', 2023],
  ['SV2023004', 'Phạm Thu Hà', 'ha.pt@eaut.edu.vn', 'Hệ thống Thông tin', 2023],
  ['SV2023005', 'Vũ Đức Mạnh', 'manh.vd@eaut.edu.vn', 'Công nghệ Thông tin', 2024],
  ['SV2023006', 'Đỗ Thị Lan', 'lan.dt@eaut.edu.vn', 'Kỹ thuật Phần mềm', 2024],
];

const SAMPLE_COURSES = [
  ['IT301', 'Cơ sở dữ liệu & SQL', 3, 'TS. Nguyễn Văn Hùng', 40],
  ['IT302', 'Phát triển Backend với Node.js', 3, 'ThS. Trần Minh Tuấn', 35],
  ['IT303', 'Lập trình hướng đối tượng (Java)', 3, 'ThS. Phạm Quốc Bảo', 45],
  ['IT304', 'Phân tích & Thiết kế hệ thống', 3, 'TS. Lê Thị Mai', 40],
  ['IT305', 'Mạng máy tính & Bảo mật cơ bản', 2, 'ThS. Hoàng Văn Sơn', 30],
];

// [student_code, course_code, grade, status]
// Lưu ý: Khóa IT305 cố tình để 0 sinh viên để minh họa rõ SQL LEFT JOIN trong thống kê!
const SAMPLE_ENROLLMENTS = [
  ['SV2023001', 'IT301', 9.0, 'completed'],
  ['SV2023001', 'IT302', 8.5, 'enrolled'],
  ['SV2023001', 'IT303', 8.0, 'completed'],
  ['SV2023002', 'IT301', 8.5, 'completed'],
  ['SV2023002', 'IT302', 9.2, 'enrolled'],
  ['SV2023003', 'IT301', 7.5, 'completed'],
  ['SV2023003', 'IT303', 8.8, 'enrolled'],
  ['SV2023004', 'IT301', 9.5, 'completed'],
  ['SV2023004', 'IT304', 8.2, 'enrolled'],
  ['SV2023005', 'IT302', null, 'enrolled'],
  ['SV2023006', 'IT303', 7.8, 'enrolled'],
];

async function seedDatabase() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'student_course_db',
  });

  try {
    for (const s of SAMPLE_STUDENTS) {
      await connection.query(
        `INSERT IGNORE INTO students (student_code, full_name, email, major, enrollment_year)
         VALUES (?, ?, ?, ?, ?)`,
        s
      );
    }

    for (const c of SAMPLE_COURSES) {
      await connection.query(
        `INSERT IGNORE INTO courses (course_code, title, credits, instructor, max_students)
         VALUES (?, ?, ?, ?, ?)`,
        c
      );
    }

    const [students] = await connection.query(
      'SELECT id, student_code FROM students'
    );
    const [courses] = await connection.query(
      'SELECT id, course_code FROM courses'
    );

    const studentMap = new Map(students.map((s) => [s.student_code, s.id]));
    const courseMap = new Map(courses.map((c) => [c.course_code, c.id]));

    let insertedEnrollments = 0;
    for (const [sCode, cCode, grade, status] of SAMPLE_ENROLLMENTS) {
      const studentId = studentMap.get(sCode);
      const courseId = courseMap.get(cCode);
      if (!studentId || !courseId) continue;

      const [res] = await connection.query(
        `INSERT IGNORE INTO enrollments (student_id, course_id, grade, status)
         VALUES (?, ?, ?, ?)`,
        [studentId, courseId, grade, status]
      );
      if (res.affectedRows > 0) insertedEnrollments++;
    }

    console.log(
      `Đã nạp dữ liệu mẫu thành công! (${students.length} sinh viên, ${courses.length} khóa học, ${insertedEnrollments} lượt đăng ký mới)`
    );
  } finally {
    await connection.end();
  }
}

seedDatabase().catch((error) => {
  console.error(
    'Lỗi khi nạp dữ liệu mẫu:',
    error.message || error.code || error
  );
  process.exit(1);
});
