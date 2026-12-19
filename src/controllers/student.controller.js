const { query, execute } = require('../config/db');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * GET /api/students?q=&major=&page=1&limit=10
 * Lấy danh sách sinh viên (tìm kiếm, lọc theo ngành, phân trang + đếm số khóa đã đăng ký bằng LEFT JOIN)
 */
async function getStudents(req, res, next) {
  try {
    const { q, major, page = 1, limit = 10 } = req.query;

    const conditions = [];
    const params = [];

    if (q && String(q).trim()) {
      const keyword = `%${String(q).trim()}%`;
      conditions.push(
        '(s.student_code LIKE ? OR s.full_name LIKE ? OR s.email LIKE ?)'
      );
      params.push(keyword, keyword, keyword);
    }

    if (major && String(major).trim()) {
      conditions.push('s.major = ?');
      params.push(String(major).trim());
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));
    const offset = (pageNum - 1) * limitNum;

    const countRows = await query(
      `SELECT COUNT(*) AS total FROM students s ${whereClause}`,
      params
    );
    const total = Number(countRows[0].total);

    const students = await query(
      `SELECT
         s.id, s.student_code, s.full_name, s.email, s.major, s.enrollment_year, s.created_at,
         COUNT(e.id) AS enrolled_courses
       FROM students s
       LEFT JOIN enrollments e
         ON e.student_id = s.id AND e.status != 'dropped'
       ${whereClause}
       GROUP BY s.id, s.student_code, s.full_name, s.email, s.major, s.enrollment_year, s.created_at
       ORDER BY s.id DESC
       LIMIT ? OFFSET ?`,
      [...params, limitNum, offset]
    );

    return res.json({
      data: students.map((s) => ({
        ...s,
        enrolled_courses: Number(s.enrolled_courses),
      })),
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/students/:id
 * Lấy chi tiết sinh viên kèm danh sách các khóa học đã đăng ký (INNER JOIN)
 */
async function getStudentById(req, res, next) {
  try {
    const studentId = parseInt(req.params.id, 10);
    if (Number.isNaN(studentId)) {
      return res.status(400).json({ message: 'ID sinh viên không hợp lệ.' });
    }

    const rows = await query('SELECT * FROM students WHERE id = ?', [studentId]);
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy sinh viên.' });
    }

    const courses = await query(
      `SELECT
         e.id AS enrollment_id,
         c.id AS course_id,
         c.course_code,
         c.title,
         c.credits,
         c.instructor,
         e.grade,
         e.status,
         e.enrolled_at
       FROM enrollments e
       INNER JOIN courses c ON c.id = e.course_id
       WHERE e.student_id = ?
       ORDER BY e.enrolled_at DESC`,
      [studentId]
    );

    return res.json({
      data: {
        ...rows[0],
        courses,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/students
 * Thêm sinh viên mới
 */
async function createStudent(req, res, next) {
  try {
    const {
      studentCode,
      fullName,
      email,
      major = 'Công nghệ Thông tin',
      enrollmentYear = 2023,
    } = req.body || {};

    if (!studentCode || !fullName || !email) {
      return res.status(400).json({
        message: 'Vui lòng nhập đầy đủ studentCode, fullName và email.',
      });
    }

    const normalizedCode = String(studentCode).trim().toUpperCase();
    const normalizedEmail = String(email).trim().toLowerCase();

    if (!EMAIL_REGEX.test(normalizedEmail)) {
      return res.status(400).json({ message: 'Email không đúng định dạng.' });
    }

    const duplicates = await query(
      'SELECT id FROM students WHERE student_code = ? OR email = ?',
      [normalizedCode, normalizedEmail]
    );
    if (duplicates.length > 0) {
      return res.status(409).json({
        message: 'Mã sinh viên hoặc email đã tồn tại trong hệ thống.',
      });
    }

    const result = await execute(
      `INSERT INTO students (student_code, full_name, email, major, enrollment_year)
       VALUES (?, ?, ?, ?, ?)`,
      [
        normalizedCode,
        String(fullName).trim(),
        normalizedEmail,
        String(major).trim(),
        Number(enrollmentYear) || 2023,
      ]
    );

    const created = await query('SELECT * FROM students WHERE id = ?', [
      result.insertId,
    ]);

    return res.status(201).json({
      message: 'Thêm sinh viên thành công.',
      data: created[0],
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * PUT /api/students/:id
 * Cập nhật thông tin sinh viên
 */
async function updateStudent(req, res, next) {
  try {
    const studentId = parseInt(req.params.id, 10);
    if (Number.isNaN(studentId)) {
      return res.status(400).json({ message: 'ID sinh viên không hợp lệ.' });
    }

    const existing = await query('SELECT * FROM students WHERE id = ?', [
      studentId,
    ]);
    if (existing.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy sinh viên.' });
    }

    const current = existing[0];
    const { studentCode, fullName, email, major, enrollmentYear } =
      req.body || {};

    const nextCode =
      studentCode !== undefined
        ? String(studentCode).trim().toUpperCase()
        : current.student_code;
    const nextName =
      fullName !== undefined ? String(fullName).trim() : current.full_name;
    const nextEmail =
      email !== undefined
        ? String(email).trim().toLowerCase()
        : current.email;
    const nextMajor =
      major !== undefined ? String(major).trim() : current.major;
    const nextYear =
      enrollmentYear !== undefined
        ? Number(enrollmentYear)
        : current.enrollment_year;

    if (!nextCode || !nextName || !EMAIL_REGEX.test(nextEmail)) {
      return res.status(400).json({ message: 'Dữ liệu cập nhật không hợp lệ.' });
    }

    const duplicates = await query(
      'SELECT id FROM students WHERE (student_code = ? OR email = ?) AND id != ?',
      [nextCode, nextEmail, studentId]
    );
    if (duplicates.length > 0) {
      return res.status(409).json({
        message: 'Mã sinh viên hoặc email bị trùng với sinh viên khác.',
      });
    }

    await execute(
      `UPDATE students
       SET student_code = ?, full_name = ?, email = ?, major = ?, enrollment_year = ?
       WHERE id = ?`,
      [nextCode, nextName, nextEmail, nextMajor, nextYear, studentId]
    );

    const updated = await query('SELECT * FROM students WHERE id = ?', [
      studentId,
    ]);
    return res.json({
      message: 'Cập nhật sinh viên thành công.',
      data: updated[0],
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * DELETE /api/students/:id
 * Xóa sinh viên (ON DELETE CASCADE tự xóa các lượt đăng ký liên quan)
 */
async function deleteStudent(req, res, next) {
  try {
    const studentId = parseInt(req.params.id, 10);
    if (Number.isNaN(studentId)) {
      return res.status(400).json({ message: 'ID sinh viên không hợp lệ.' });
    }

    const result = await execute('DELETE FROM students WHERE id = ?', [
      studentId,
    ]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Không tìm thấy sinh viên.' });
    }

    return res.json({ message: 'Xóa sinh viên thành công.' });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getStudents,
  getStudentById,
  createStudent,
  updateStudent,
  deleteStudent,
};
