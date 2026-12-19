const path = require('path');

let pool = null;
let sqliteDb = null;

function getDbClient() {
  return (process.env.DB_CLIENT || 'mysql').toLowerCase();
}

/**
 * Khởi tạo kết nối CSDL (MySQL trên XAMPP hoặc SQLite cho môi trường test)
 */
async function initDb() {
  const client = getDbClient();

  if (client === 'mysql') {
    const mysql = require('mysql2/promise');
    pool = mysql.createPool({
      host: process.env.DB_HOST || 'localhost',
      port: Number(process.env.DB_PORT || 3306),
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'student_course_db',
      waitForConnections: true,
      connectionLimit: 10,
    });

    const conn = await pool.getConnection();
    conn.release();
    return;
  }

  // SQLite tích hợp sẵn trong Node.js (dùng chạy automated test không ảnh hưởng MySQL)
  const { DatabaseSync } = require('node:sqlite');
  const dbPath =
    process.env.SQLITE_PATH ||
    path.join(__dirname, '..', '..', 'student_course.db');

  sqliteDb = new DatabaseSync(dbPath);
  sqliteDb.exec('PRAGMA foreign_keys = ON;');

  sqliteDb.exec(`
    CREATE TABLE IF NOT EXISTS students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_code TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      major TEXT NOT NULL DEFAULT 'Công nghệ Thông tin',
      enrollment_year INTEGER NOT NULL DEFAULT 2023,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS courses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      course_code TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      credits INTEGER NOT NULL DEFAULT 3,
      instructor TEXT NOT NULL,
      max_students INTEGER NOT NULL DEFAULT 40,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS enrollments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      course_id INTEGER NOT NULL,
      grade REAL NULL,
      status TEXT NOT NULL DEFAULT 'enrolled' CHECK (status IN ('enrolled', 'completed', 'dropped')),
      enrolled_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
      FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
      UNIQUE (student_id, course_id)
    );
  `);
}

async function query(sql, params = []) {
  if (getDbClient() === 'mysql') {
    const [rows] = await pool.query(sql, params);
    return rows;
  }

  const stmt = sqliteDb.prepare(sql);
  return stmt.all(...params);
}

async function execute(sql, params = []) {
  if (getDbClient() === 'mysql') {
    const [result] = await pool.query(sql, params);
    return {
      insertId: result.insertId,
      affectedRows: result.affectedRows,
    };
  }

  const stmt = sqliteDb.prepare(sql);
  const result = stmt.run(...params);
  return {
    insertId: Number(result.lastInsertRowid),
    affectedRows: Number(result.changes),
  };
}

async function closeDb() {
  if (pool) {
    await pool.end();
    pool = null;
  }
  if (sqliteDb) {
    sqliteDb.close();
    sqliteDb = null;
  }
}

module.exports = { initDb, query, execute, closeDb, getDbClient };
