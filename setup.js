const db = require('./db');
const bcrypt = require('bcryptjs');

async function setup() {
    try {
        console.log("Initializing database tables...");

        // 1. Create Users Table
        await db.query(`
            CREATE TABLE IF NOT EXISTS users (
                id INT AUTO_INCREMENT PRIMARY KEY,
                username VARCHAR(50) NOT NULL UNIQUE,
                email VARCHAR(100),
                password VARCHAR(255) NOT NULL,
                role ENUM('admin', 'employee') DEFAULT 'employee',
                reset_token VARCHAR(255) NULL DEFAULT NULL,
                reset_token_expires DATETIME NULL DEFAULT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            ) ENGINE=InnoDB
        `);
        console.log("- Users table checked/created");

        // 2. Create Employees Table
        await db.query(`
            CREATE TABLE IF NOT EXISTS employees (
                id INT AUTO_INCREMENT PRIMARY KEY,
                user_id INT NOT NULL,
                first_name VARCHAR(50) NOT NULL,
                last_name VARCHAR(50) NOT NULL,
                email VARCHAR(100),
                phone VARCHAR(20),
                position VARCHAR(50),
                salary DECIMAL(10, 2),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            ) ENGINE=InnoDB
        `);
        console.log("- Employees table checked/created");

        // 3. Create Tasks Table
        await db.query(`
            CREATE TABLE IF NOT EXISTS tasks (
                id INT AUTO_INCREMENT PRIMARY KEY,
                title VARCHAR(100) NOT NULL,
                description TEXT,
                assigned_to INT,
                due_date DATE,
                status ENUM('Pending', 'In Progress', 'Completed') DEFAULT 'Pending',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (assigned_to) REFERENCES employees(id) ON DELETE SET NULL
            ) ENGINE=InnoDB
        `);
        console.log("- Tasks table checked/created");

        // 4. Create Activity Logs Table
        await db.query(`
            CREATE TABLE IF NOT EXISTS activity_logs (
                id INT AUTO_INCREMENT PRIMARY KEY,
                user_id INT,
                action VARCHAR(255) NOT NULL,
                timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
            ) ENGINE=InnoDB
        `);
        console.log("- Activity Logs table checked/created");

        // 5. Seed Default Admin User
        const [users] = await db.query("SELECT * FROM users WHERE username = 'admin'");
        if (users.length === 0) {
            const salt = await bcrypt.genSalt(10);
            const hashedPassword = await bcrypt.hash('password123', salt);
            await db.query("INSERT INTO users (username, email, password, role) VALUES (?, ?, ?, ?)", ['admin', 'admin@example.com', hashedPassword, 'admin']);
            console.log("- Default admin user created (Username: admin, Password: password123)");
        } else {
            console.log("- Admin user already exists");
        }

        console.log("\nDatabase setup completed successfully!");
        process.exit();
    } catch (error) {
        console.error("Setup failed:", error);
        process.exit(1);
    }
}

setup();