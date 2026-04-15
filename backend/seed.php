<?php
require __DIR__ . '/db.php';

try {
    // Use prepared statements for security and consistency
    $username = 'admin';
    $password = password_hash('password123', PASSWORD_DEFAULT);
    $role = 'admin';

    $stmt = $pdo->prepare("INSERT IGNORE INTO users (username, password, role) VALUES (?, ?, ?)");
    $stmt->execute([$username, $password, $role]);

    echo "Admin user seed script executed successfully. <br>";
    echo "Username: admin <br>";
    echo "Password: password123";
} catch (PDOException $e) {
    echo "Error: " . $e->getMessage();
}
?>