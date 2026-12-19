require('dotenv').config({ override: true });
const app = require('./app');
const { initDb, getDbClient } = require('./config/db');

const PORT = process.env.PORT || 3001;

async function startServer() {
  try {
    await initDb();
    app.listen(PORT, () => {
      const dbInfo =
        getDbClient() === 'mysql'
          ? `mysql - ${process.env.DB_NAME || 'student_course_db'}`
          : 'sqlite';
      console.log(
        `Server đang chạy tại http://localhost:${PORT} (DB: ${dbInfo})`
      );
    });
  } catch (error) {
    console.error('Không thể khởi động server:', error.message || error);
    process.exit(1);
  }
}

startServer();
