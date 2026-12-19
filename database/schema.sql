-- Tạo cơ sở dữ liệu quản lý Sinh viên & Khóa học (MySQL)
CREATE DATABASE IF NOT EXISTS student_course_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE student_course_db;

-- 1. Bảng Sinh viên
CREATE TABLE IF NOT EXISTS students (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_code VARCHAR(20) NOT NULL UNIQUE,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  major VARCHAR(100) NOT NULL DEFAULT 'Công nghệ Thông tin',
  enrollment_year INT NOT NULL DEFAULT 2023,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_students_major (major)
);

-- 2. Bảng Khóa học / Học phần
CREATE TABLE IF NOT EXISTS courses (
  id INT AUTO_INCREMENT PRIMARY KEY,
  course_code VARCHAR(20) NOT NULL UNIQUE,
  title VARCHAR(180) NOT NULL,
  credits INT NOT NULL DEFAULT 3,
  instructor VARCHAR(120) NOT NULL,
  max_students INT NOT NULL DEFAULT 40,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. Bảng Đăng ký học phần (Bảng trung gian xử lý quan hệ N - N giữa students và courses)
CREATE TABLE IF NOT EXISTS enrollments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  course_id INT NOT NULL,
  grade DECIMAL(4, 2) NULL,
  status ENUM('enrolled', 'completed', 'dropped') NOT NULL DEFAULT 'enrolled',
  enrolled_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_enrollments_student
    FOREIGN KEY (student_id) REFERENCES students(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_enrollments_course
    FOREIGN KEY (course_id) REFERENCES courses(id)
    ON DELETE CASCADE,
  -- Ngăn 1 sinh viên đăng ký trùng cùng 1 khóa học 2 lần
  UNIQUE KEY uq_student_course (student_id, course_id),
  INDEX idx_enrollments_course (course_id),
  INDEX idx_enrollments_student (student_id)
);
