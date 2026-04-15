<?php
session_start();
require __DIR__ . '/../db.php';
header('Content-Type: application/json');

// Admin-only endpoint
if (!isset($_SESSION['user_id']) || $_SESSION['role'] !== 'admin') {
    http_response_code(403);
    echo json_encode(['success' => false, 'message' => 'Forbidden']);
    exit;
}

$data = json_decode(file_get_contents("php://input"), true);
$employeeId = $data['employee_id'] ?? null;

if (!$employeeId) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Employee ID is required']);
    exit;
}

try {
    $stmt = $pdo->prepare(
        "UPDATE employees SET first_name = ?, last_name = ?, email = ?, phone = ?, position = ?, salary = ? WHERE id = ?"
    );
    $stmt->execute([
        $data['first_name'],
        $data['last_name'],
        $data['email'],
        $data['phone'],
        $data['position'],
        $data['salary'],
        $employeeId
    ]);

    // Also update the username in the users table if the email has changed
    $userStmt = $pdo->prepare("UPDATE users SET username = ? WHERE id = (SELECT user_id FROM employees WHERE id = ?)");
    $userStmt->execute([$data['email'], $employeeId]);

    $userId = $_SESSION['user_id'];
    $action = "Updated details for employee ID $employeeId";
    $logStmt = $pdo->prepare("INSERT INTO activity_logs (user_id, action) VALUES (?, ?)");
    $logStmt->execute([$userId, $action]);

    echo json_encode(['success' => true, 'message' => 'Employee updated successfully.']);
} catch (PDOException $e) {
    if ($e->errorInfo[1] == 1062) { // Duplicate entry for email
        http_response_code(409);
        echo json_encode(['success' => false, 'message' => 'This email address is already in use.']);
    } else {
        http_response_code(500);
        echo json_encode(['success' => false, 'message' => 'Database error: ' . $e->getMessage()]);
    }
}
?>