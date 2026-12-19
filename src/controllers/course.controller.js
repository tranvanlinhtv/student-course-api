const { query, execute } = require('../config/db');

/**
 * GET /api/courses?q=&page=1&limit=10
 * Lấy danh sách khóa học (tìm kiếm, phân trang + đếm sĩ số hiện tại bằng LEFT JOIN & GROUP BY)
 */
async function getCourses(req, res, next) {
  try {
    const { q, page = 1, limit = 10 } = req.query;

    const conditions = [];
    const params = [];

    if (q && String(q).trim()) {
      const keyword = `%${String(q).trim()}%`;
      conditions.push(
        '(c.course_code LIKE ? OR c.title LIKE ? OR c.instructor LIKE ?)'
      );
      params.push(keyword, keyword, keyword);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));
    const offset = (pageNum - 1) * limitNum;

    const countRows = await query(
      `SELECT COUNT(*) AS total FROM courses c ${whereClause}`,
      params
    );
    const total = Number(countRows[0].total);

    const courses = await query(
      `SELECT
         c.id, c.course_code, c.title, c.credits, c.instructor, c.max_students, c.created_at,
         COUNT(e.id) AS enrolled_count
       FROM courses c
       LEFT JOIN enrollments e
         ON e.course_id = c.id AND e.status != 'dropped'
       ${whereClause}
       GROUP BY c.id, c.course_code, c.title, c.credits, c.instructor, c.max_students, c.created_at
       ORDER BY c.id DESC
       LIMIT ? OFFSET ?`,
      [...params, limitNum, offset]
    );

    return res.json({
      data: courses.map((c) => ({
        ...c,
        enrolled_count: Number(c.enrolled_count),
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
 * GET /api/courses/:id
 * Lấy chi tiết khóa học kèm danh sách sinh viên đang theo học (INNER JOIN)
 */
async function getCourseById(req, res, next) {
  try {
    const courseId = parseInt(req.params.id, 10);
    if (Number.isNaN(courseId)) {
      return res.status(400).json({ message: 'ID khóa học không hợp lệ.' });
    }

    const rows = await query('SELECT * FROM courses WHERE id = ?', [courseId]);
    if (rows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy khóa học.' });
    }

    const students = await query(
      `SELECT
         e.id AS enrollment_id,
         s.id AS student_id,
         s.student_code,
         s.full_name,
         s.email,
         s.major,
         e.grade,
         e.status,
         e.enrolled_at
       FROM enrollments e
       INNER JOIN students s ON s.id = e.student_id
       WHERE e.course_id = ?
       ORDER BY e.enrolled_at DESC`,
      [courseId]
    );

    return res.json({
      data: {
        ...rows[0],
        students,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/courses
 * Tạo khóa học mới
 */
async function createCourse(req, res, next) {
  try {
    const {
      courseCode,
      title,
      credits = 3,
      instructor,
      maxStudents = 40,
    } = req.body || {};

    if (!courseCode || !title || !instructor) {
      return res.status(400).json({
        message: 'Vui lòng nhập đầy đủ courseCode, title và instructor.',
      });
    }

    const normalizedCode = String(courseCode).trim().toUpperCase();
    const creditsNum = Number(credits);
    const maxNum = Number(maxStudents);

    if (Number.isNaN(creditsNum) || creditsNum < 1 || creditsNum > 10) {
      return res.status(400).json({ message: 'Số tín chỉ phải từ 1 đến 10.' });
    }
    if (Number.isNaN(maxNum) || maxNum < 1) {
      return res
        .status(400)
        .json({ message: 'Sĩ số tối đa (maxStudents) phải >= 1.' });
    }

    const duplicates = await query(
      'SELECT id FROM courses WHERE course_code = ?',
      [normalizedCode]
    );
    if (duplicates.length > 0) {
      return res.status(409).json({ message: 'Mã khóa học đã tồn tại.' });
    }

    const result = await execute(
      `INSERT INTO courses (course_code, title, credits, instructor, max_students)
       VALUES (?, ?, ?, ?, ?)`,
      [
        normalizedCode,
        String(title).trim(),
        creditsNum,
        String(instructor).trim(),
        maxNum,
      ]
    );

    const created = await query('SELECT * FROM courses WHERE id = ?', [
      result.insertId,
    ]);

    return res.status(201).json({
      message: 'Tạo khóa học thành công.',
      data: created[0],
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * PUT /api/courses/:id
 * Cập nhật thông tin khóa học
 */
async function updateCourse(req, res, next) {
  try {
    const courseId = parseInt(req.params.id, 10);
    if (Number.isNaN(courseId)) {
      return res.status(400).json({ message: 'ID khóa học không hợp lệ.' });
    }

    const existing = await query('SELECT * FROM courses WHERE id = ?', [
      courseId,
    ]);
    if (existing.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy khóa học.' });
    }

    const current = existing[0];
    const { courseCode, title, credits, instructor, maxStudents } =
      req.body || {};

    const nextCode =
      courseCode !== undefined
        ? String(courseCode).trim().toUpperCase()
        : current.course_code;
    const nextTitle =
      title !== undefined ? String(title).trim() : current.title;
    const nextCredits =
      credits !== undefined ? Number(credits) : current.credits;
    const nextInstructor =
      instructor !== undefined
        ? String(instructor).trim()
        : current.instructor;
    const nextMax =
      maxStudents !== undefined ? Number(maxStudents) : current.max_students;

    if (!nextCode || !nextTitle || !nextInstructor || nextMax < 1) {
      return res.status(400).json({ message: 'Dữ liệu cập nhật không hợp lệ.' });
    }

    const duplicates = await query(
      'SELECT id FROM courses WHERE course_code = ? AND id != ?',
      [nextCode, courseId]
    );
    if (duplicates.length > 0) {
      return res
        .status(409)
        .json({ message: 'Mã khóa học bị trùng với khóa học khác.' });
    }

    await execute(
      `UPDATE courses
       SET course_code = ?, title = ?, credits = ?, instructor = ?, max_students = ?
       WHERE id = ?`,
      [nextCode, nextTitle, nextCredits, nextInstructor, nextMax, courseId]
    );

    const updated = await query('SELECT * FROM courses WHERE id = ?', [
      courseId,
    ]);
    return res.json({
      message: 'Cập nhật khóa học thành công.',
      data: updated[0],
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * DELETE /api/courses/:id
 * Xóa khóa học
 */
async function deleteCourse(req, res, next) {
  try {
    const courseId = parseInt(req.params.id, 10);
    if (Number.isNaN(courseId)) {
      return res.status(400).json({ message: 'ID khóa học không hợp lệ.' });
    }

    const result = await execute('DELETE FROM courses WHERE id = ?', [courseId]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Không tìm thấy khóa học.' });
    }

    return res.json({ message: 'Xóa khóa học thành công.' });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getCourses,
  getCourseById,
  createCourse,
  updateCourse,
  deleteCourse,
};
