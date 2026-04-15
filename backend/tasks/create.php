<?php
session_start();
require __DIR__ . '/../db.php';
header('Content-Type: application/json');

// Ensure the user is logged in
if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['success' => false, 'message' => 'Unauthorized']);
    exit;
}

if ($_SESSION['role'] !== 'admin') {
    http_response_code(403);
    echo json_encode(['success' => false, 'message' => 'Forbidden: Admins only']);
    exit;
}

$data = json_decode(file_get_contents("php://input"), true);

try {
    $stmt = $pdo->prepare("INSERT INTO tasks (title, description, assigned_to, due_date, status) VALUES (?, ?, ?, ?, 'Pending')");
    $stmt->execute([
        $data['title'] ?? '',
        $data['description'] ?? '',
        $data['assigned_to'] ?? null,
        $data['due_date'] ?? null
    ]);
    $taskId = $pdo->lastInsertId();

    // Log the action
    $userId = $_SESSION['user_id'];
    $action = "Created new task ID $taskId";
    $logStmt = $pdo->prepare("INSERT INTO activity_logs (user_id, action) VALUES (?, ?)");
    $logStmt->execute([$userId, $action]);

    echo json_encode(['success' => true, 'task_id' => $taskId]);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => $e->getMessage()]);
}
?>