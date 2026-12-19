const { query, execute } = require('../config/db');

const VALID_STATUSES = ['enrolled', 'completed', 'dropped'];

/**
 * GET /api/enrollments?studentId=&courseId=&status=
 * Lấy danh sách đăng ký môn học kèm thông tin sinh viên và khóa học (INNER JOIN 3 bảng)
 */
async function getEnrollments(req, res, next) {
  try {
    const { studentId, courseId, status } = req.query;

    const conditions = [];
    const params = [];

    if (studentId) {
      conditions.push('e.student_id = ?');
      params.push(parseInt(studentId, 10));
    }

    if (courseId) {
      conditions.push('e.course_id = ?');
      params.push(parseInt(courseId, 10));
    }

    if (status) {
      if (!VALID_STATUSES.includes(status)) {
        return res.status(400).json({
          message: `status không hợp lệ. Chỉ chấp nhận: ${VALID_STATUSES.join(', ')}`,
        });
      }
      conditions.push('e.status = ?');
      params.push(status);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const rows = await query(
      `SELECT
         e.id,
         e.student_id,
         s.student_code,
         s.full_name AS student_name,
         e.course_id,
         c.course_code,
         c.title AS course_title,
         c.credits,
         e.grade,
         e.status,
         e.enrolled_at
       FROM enrollments e
       INNER JOIN students s ON s.id = e.student_id
       INNER JOIN courses c ON c.id = e.course_id
       ${whereClause}
       ORDER BY e.enrolled_at DESC, e.id DESC`,
      params
    );

    return res.json({ data: rows });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/enrollments
 * Đăng ký môn học cho sinh viên (kiểm tra tồn tại, chống trùng môn, kiểm tra sĩ số tối đa)
 */
async function createEnrollment(req, res, next) {
  try {
    const studentId = parseInt(req.body?.studentId, 10);
    const courseId = parseInt(req.body?.courseId, 10);

    if (Number.isNaN(studentId) || Number.isNaN(courseId)) {
      return res.status(400).json({
        message: 'Vui lòng cung cấp studentId và courseId hợp lệ.',
      });
    }

    // 1. Kiểm tra sinh viên có tồn tại không
    const students = await query('SELECT id FROM students WHERE id = ?', [
      studentId,
    ]);
    if (students.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy sinh viên.' });
    }

    // 2. Kiểm tra khóa học có tồn tại không
    const courses = await query(
      'SELECT id, max_students FROM courses WHERE id = ?',
      [courseId]
    );
    if (courses.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy khóa học.' });
    }

    // 3. Kiểm tra sinh viên đã đăng ký khóa này chưa (trùng quan hệ N-N)
    const duplicate = await query(
      'SELECT id FROM enrollments WHERE student_id = ? AND course_id = ?',
      [studentId, courseId]
    );
    if (duplicate.length > 0) {
      return res.status(409).json({
        message: 'Sinh viên này đã đăng ký khóa học này rồi.',
      });
    }

    // 4. Kiểm tra sĩ số tối đa của khóa học
    const countRows = await query(
      `SELECT COUNT(*) AS current_count
       FROM enrollments
       WHERE course_id = ? AND status != 'dropped'`,
      [courseId]
    );
    const currentCount = Number(countRows[0].current_count);
    if (currentCount >= Number(courses[0].max_students)) {
      return res.status(400).json({
        message: 'Khóa học đã đạt sĩ số tối đa, không thể đăng ký thêm.',
      });
    }

    const result = await execute(
      'INSERT INTO enrollments (student_id, course_id, status) VALUES (?, ?, ?)',
      [studentId, courseId, 'enrolled']
    );

    const created = await query(
      `SELECT
         e.id, e.student_id, s.student_code, s.full_name AS student_name,
         e.course_id, c.course_code, c.title AS course_title,
         e.grade, e.status, e.enrolled_at
       FROM enrollments e
       INNER JOIN students s ON s.id = e.student_id
       INNER JOIN courses c ON c.id = e.course_id
       WHERE e.id = ?`,
      [result.insertId]
    );

    return res.status(201).json({
      message: 'Đăng ký môn học thành công.',
      data: created[0],
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * PUT /api/enrollments/:id
 * Cập nhật điểm số (grade) hoặc trạng thái (enrolled / completed / dropped)
 */
async function updateEnrollment(req, res, next) {
  try {
    const enrollmentId = parseInt(req.params.id, 10);
    if (Number.isNaN(enrollmentId)) {
      return res.status(400).json({ message: 'ID đăng ký không hợp lệ.' });
    }

    const existing = await query('SELECT * FROM enrollments WHERE id = ?', [
      enrollmentId,
    ]);
    if (existing.length === 0) {
      return res
        .status(404)
        .json({ message: 'Không tìm thấy bản ghi đăng ký.' });
    }

    const current = existing[0];
    const { grade, status } = req.body || {};

    let nextGrade = current.grade;
    if (grade !== undefined) {
      if (grade === null || grade === '') {
        nextGrade = null;
      } else {
        const gradeNum = Number(grade);
        if (Number.isNaN(gradeNum) || gradeNum < 0 || gradeNum > 10) {
          return res.status(400).json({
            message: 'Điểm số (grade) phải nằm trong khoảng từ 0 đến 10.',
          });
        }
        nextGrade = gradeNum;
      }
    }

    const nextStatus = status !== undefined ? status : current.status;
    if (!VALID_STATUSES.includes(nextStatus)) {
      return res.status(400).json({
        message: `status không hợp lệ. Chỉ chấp nhận: ${VALID_STATUSES.join(', ')}`,
      });
    }

    await execute(
      'UPDATE enrollments SET grade = ?, status = ? WHERE id = ?',
      [nextGrade, nextStatus, enrollmentId]
    );

    const updated = await query('SELECT * FROM enrollments WHERE id = ?', [
      enrollmentId,
    ]);
    return res.json({
      message: 'Cập nhật kết quả học phần thành công.',
      data: updated[0],
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * DELETE /api/enrollments/:id
 * Hủy đăng ký môn học
 */
async function deleteEnrollment(req, res, next) {
  try {
    const enrollmentId = parseInt(req.params.id, 10);
    if (Number.isNaN(enrollmentId)) {
      return res.status(400).json({ message: 'ID đăng ký không hợp lệ.' });
    }

    const result = await execute('DELETE FROM enrollments WHERE id = ?', [
      enrollmentId,
    ]);
    if (result.affectedRows === 0) {
      return res
        .status(404)
        .json({ message: 'Không tìm thấy bản ghi đăng ký.' });
    }

    return res.json({ message: 'Hủy đăng ký môn học thành công.' });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getEnrollments,
  createEnrollment,
  updateEnrollment,
  deleteEnrollment,
};
