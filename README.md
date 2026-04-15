# Employee Task Management System

![Project Status](https://img.shields.io/badge/status-active-success.svg)
![License](https://img.shields.io/badge/license-MIT-blue.svg)

A full-stack **Employee & Task Management System** designed to simulate real-world enterprise application workflows. This project demonstrates proficiency in relational database design, secure authentication, role-based access control (RBAC), and full CRUD operations.

## 🚀 Key Features

### 🔐 Security & Authentication
- **Role-Based Access Control (RBAC):** Distinct dashboards and permissions for **Admins** and **Employees**.
- **Secure Authentication:** Password hashing using `bcrypt` (via PHP `password_hash`).
- **Session Management:** Secure login/logout flows with session protection.
- **XSS Protection:** Output escaping on the frontend to prevent script injection.

### 👥 Employee Management
- **CRUD Operations:** Add, edit, and delete employee records.
- **Transactional Integrity:** Deleting an employee safely unassigns their tasks and removes linked user accounts using SQL transactions (`BEGIN TRANSACTION`, `COMMIT`, `ROLLBACK`).
- **Search & Pagination:** Server-side pagination and search functionality for managing large datasets.

### 📋 Task Management
- **Workflow Tracking:** Assign tasks with statuses (Pending, In Progress, Completed).
- **Dynamic Filtering:** Filter tasks by status or search by title.
- **Visual Dashboard:** Interactive charts (Chart.js) visualizing task distribution.

### 🛡️ Administrative Control
- **Activity Logging:** Comprehensive audit log tracking all system actions (logins, updates, deletions).
- **Data Export:** Export activity logs to CSV for external reporting.
- **Password Resets:** Admin capability to reset employee passwords.

## 🛠️ Tech Stack

- **Frontend:** HTML5, CSS3 (Custom Variables, Flexbox/Grid), JavaScript (ES6+, Fetch API), Chart.js
- **Backend:** PHP (PDO for database interaction)
- **Database:** MySQL (Relational schema with Foreign Keys and Constraints)

## 💾 Database Schema

The project uses a normalized relational database structure:

- **`users`**: Stores authentication credentials and roles.
- **`employees`**: Stores profile data, linked to `users`.
- **`tasks`**: Stores task details, linked to `employees`.
- **`activity_logs`**: Stores audit trails, linked to `users`.

## ⚙️ Installation & Setup

1.  **Clone the repository:**
    ```bash
    git clone https://github.com/yourusername/employee-task-system.git
    ```

2.  **Setup Database:**
    - Import the `database/database.sql` file into your MySQL server.
    - This will create the database, tables, and constraints.

3.  **Configure Connection:**
    - Edit `backend/db.php` or set the following environment variables:
        - `DB_HOST` (default: localhost)
        - `DB_NAME` (default: employee_task_system)
        - `DB_USER` (default: root)
        - `DB_PASS`

4.  **Seed Admin User:**
    - Run `backend/seed.php` once to create the initial admin account.
    - **Default Admin:** `admin` / `password123`

5.  **Run the Application:**
    - Serve the project using Apache (XAMPP/WAMP) or the PHP built-in server:
    ```bash
    php -S localhost:8000
    ```
    - Navigate to `http://localhost:8000/frontend/login.html`.

## 📈 What This Project Demonstrates

This project was built to showcase **backend logic** and **database integrity**. It handles edge cases like deleting a user with active tasks, prevents SQL injection via prepared statements, and maintains a clean separation of concerns between the frontend and backend.