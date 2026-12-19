require('dotenv').config({ override: true });
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

async function initMysqlDatabase() {
  const schemaPath = path.join(__dirname, '..', '..', 'database', 'schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true,
  });

  try {
    await connection.query(schemaSql);
    console.log(
      `Đã tạo thành công cơ sở dữ liệu "${process.env.DB_NAME || 'student_course_db'}" cùng 3 bảng (students, courses, enrollments)!`
    );
  } finally {
    await connection.end();
  }
}

initMysqlDatabase().catch((error) => {
  console.error(
    'Lỗi khi khởi tạo CSDL MySQL:',
    error.message || error.code || error
  );
  if (error.code === 'ECONNREFUSED') {
    console.error('Gợi ý: Hãy bật MySQL trong XAMPP Control Panel trước.');
  }
  process.exit(1);
});
