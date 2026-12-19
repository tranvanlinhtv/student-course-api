# Student & Course Management REST API

Hệ thống Backend RESTful API quản lý **Sinh viên, Khóa học và Đăng ký học phần** (quan hệ **N - N**) xây dựng bằng **Node.js, Express.js và MySQL**.

## Điểm nổi bật về SQL & Backend

- **Thiết kế CSDL quan hệ N - N:** 3 bảng `students`, `courses`, `enrollments` với khóa ngoại `ON DELETE CASCADE`, `UNIQUE (student_id, course_id)` chống đăng ký trùng môn và các chỉ mục tối ưu truy vấn.
- **Nghiệp vụ đăng ký học phần:** Kiểm tra tồn tại, chống trùng đăng ký (`409 Conflict`) và kiểm tra sĩ số tối đa `max_students` (`400 Bad Request`).
- **Truy vấn SQL nâng cao:**
  - `INNER JOIN` 3 bảng khi xem danh sách đăng ký, chi tiết môn học của sinh viên và danh sách sinh viên của khóa học.
  - `LEFT JOIN` + `COUNT` + `AVG` + `GROUP BY` trong API thống kê khóa học (hiển thị cả khóa chưa có sinh viên nào).
  - Tìm kiếm (`LIKE`), phân trang (`LIMIT` / `OFFSET`) và chống SQL Injection bằng Parameterized Queries (`?`).
- **Giao diện Web quản lý & Test tự động:** Tích hợp giao diện demo trực quan và bộ test end-to-end bằng `node:test`.

## Cấu trúc thư mục

```text
student-course-api/
├── database/
│   └── schema.sql                   # Script tạo CSDL & 3 bảng N-N trên MySQL
├── public/                          # Giao diện Web quản lý kết nối trực tiếp API
├── src/
│   ├── config/db.js                 # Kết nối MySQL / SQLite
│   ├── controllers/
│   │   ├── student.controller.js    # CRUD, tìm kiếm, phân trang sinh viên
│   │   ├── course.controller.js     # CRUD, tìm kiếm, phân trang khóa học
│   │   ├── enrollment.controller.js # Đăng ký môn N-N, check sĩ số, nhập điểm
│   │   └── stats.controller.js      # Thống kê tổng quan & theo khóa học
│   ├── routes/                      # Định tuyến API
│   ├── scripts/
│   │   ├── initMysql.js             # Tự động tạo DB trên MySQL (XAMPP)
│   │   └── seedMysql.js             # Nạp dữ liệu mẫu sinh viên, khóa học, đăng ký
│   ├── app.js
│   └── server.js
└── tests/api.test.js                # Bộ kiểm thử tự động API
```

## Danh sách API Endpoints

| Nhóm | Method | Endpoint | Mô tả |
|---|---|---|---|
| **Students** | `GET` | `/api/students?q=&major=&page=&limit=` | Danh sách sinh viên (tìm kiếm, phân trang) |
| | `GET` | `/api/students/:id` | Chi tiết sinh viên + các môn đã đăng ký (`INNER JOIN`) |
| | `POST / PUT / DELETE` | `/api/students` | Thêm / sửa / xóa sinh viên |
| **Courses** | `GET` | `/api/courses?q=&page=&limit=` | Danh sách khóa học + sĩ số hiện tại (`LEFT JOIN`) |
| | `GET` | `/api/courses/:id` | Chi tiết khóa học + danh sách sinh viên (`INNER JOIN`) |
| | `POST / PUT / DELETE` | `/api/courses` | Thêm / sửa / xóa khóa học |
| **Enrollments** | `GET` | `/api/enrollments` | Danh sách đăng ký môn học (`INNER JOIN` 3 bảng) |
| | `POST` | `/api/enrollments` | Đăng ký môn (check trùng & check `max_students`) |
| | `PUT / DELETE` | `/api/enrollments/:id` | Cập nhật điểm/trạng thái hoặc hủy đăng ký |
| **Stats** | `GET` | `/api/stats/overview` | Thống kê tổng quan toàn hệ thống |
| | `GET` | `/api/stats/courses` | Thống kê sĩ số, tỷ lệ lấp đầy & điểm TB từng khóa (`LEFT JOIN` + `GROUP BY`) |

## Hướng dẫn chạy dự án

```powershell
# 1. Cài đặt thư viện
npm.cmd install

# 2. Tạo CSDL student_course_db trên MySQL (XAMPP) và nạp dữ liệu mẫu
npm.cmd run db:init
npm.cmd run db:seed

# 3. Khởi động server tại http://localhost:3001
npm.cmd run dev

# 4. Chạy bộ test tự động
npm.cmd test
```
