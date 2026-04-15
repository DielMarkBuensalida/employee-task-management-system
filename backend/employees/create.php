<?php
session_start();
require __DIR__ . '/../db.php';
header('Content-Type: application/json');

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['success' => false, 'message' => 'Unauthorized']);
    exit;
}

if ($_SESSION['role'] !== 'admin') {
    http_response_code(403);
    echo json_encode(['success' => false, 'message' => 'Access denied. Only admins can create employees.']);
    exit;
}

$data = json_decode(file_get_contents("php://input"), true);

try {
    $pdo->beginTransaction();

    // 1. Create a User Login for the employee (Default password: password123)
    $defaultPass = password_hash('password123', PASSWORD_DEFAULT);
    $stmt = $pdo->prepare("INSERT INTO users (username, password, role) VALUES (?, ?, 'employee')");
    $stmt->execute([$data['email'], $defaultPass]);
    $userId = $pdo->lastInsertId();

    // 2. Create Employee Record
    $stmt = $pdo->prepare("INSERT INTO employees (user_id, first_name, last_name, email, phone, position, salary) VALUES (?, ?, ?, ?, ?, ?, ?)");
    $stmt->execute([
        $userId,
        $data['first_name'],
        $data['last_name'],
        $data['email'],
        $data['phone'],
        $data['position'],
        $data['salary']
    ]);

    $pdo->commit();
    echo json_encode(['success' => true]);
} catch (Exception $e) {
    $pdo->rollBack();
    echo json_encode(['success' => false, 'message' => $e->getMessage()]);
}
?>