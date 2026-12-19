const { query } = require('../config/db');

/**
 * GET /api/stats/overview
 * Thống kê tổng quan toàn hệ thống
 */
async function getOverviewStats(req, res, next) {
  try {
    const [studentRow] = await query('SELECT COUNT(*) AS total FROM students');
    const [courseRow] = await query('SELECT COUNT(*) AS total FROM courses');
    const [enrollRow] = await query(
      `SELECT
         COUNT(*) AS total_enrollments,
         ROUND(AVG(grade), 2) AS avg_grade
       FROM enrollments
       WHERE status != 'dropped'`
    );

    return res.json({
      overview: {
        totalStudents: Number(studentRow.total),
        totalCourses: Number(courseRow.total),
        totalEnrollments: Number(enrollRow.total_enrollments),
        averageGrade:
          enrollRow.avg_grade !== null ? Number(enrollRow.avg_grade) : null,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/stats/courses
 * Thống kê số lượng sinh viên, tỷ lệ lấp đầy và điểm trung bình theo từng khóa học
 * Dùng LEFT JOIN + GROUP BY để hiển thị cả những khóa chưa có sinh viên nào (0 sinh viên)
 */
async function getCourseStats(req, res, next) {
  try {
    const rows = await query(
      `SELECT
         c.id,
         c.course_code,
         c.title,
         c.credits,
         c.instructor,
         c.max_students,
         COUNT(e.id) AS student_count,
         ROUND(AVG(e.grade), 2) AS avg_grade
       FROM courses c
       LEFT JOIN enrollments e
         ON e.course_id = c.id AND e.status != 'dropped'
       GROUP BY c.id, c.course_code, c.title, c.credits, c.instructor, c.max_students
       ORDER BY student_count DESC, c.course_code ASC`
    );

    const data = rows.map((row) => {
      const studentCount = Number(row.student_count);
      const maxStudents = Number(row.max_students);
      return {
        id: row.id,
        course_code: row.course_code,
        title: row.title,
        credits: Number(row.credits),
        instructor: row.instructor,
        max_students: maxStudents,
        student_count: studentCount,
        fill_rate:
          maxStudents > 0
            ? Math.round((studentCount / maxStudents) * 100)
            : 0,
        avg_grade: row.avg_grade !== null ? Number(row.avg_grade) : null,
      };
    });

    return res.json({ data });
  } catch (error) {
    return next(error);
  }
}

module.exports = { getOverviewStats, getCourseStats };
