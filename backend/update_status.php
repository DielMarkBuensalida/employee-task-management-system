<?php
require __DIR__ . '/db.php';

header('Content-Type: application/json');
session_start();

if ($_SERVER['REQUEST_METHOD'] !== 'PUT') {
    http_response_code(405);
    echo json_encode(['success' => false, 'message' => 'Method not allowed']);
    exit;
}

if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['success' => false, 'message' => 'Unauthorized']);
    exit;
}

$input = json_decode(file_get_contents('php://input'), true);
$taskId = $input['task_id'] ?? null;
$status = $input['status'] ?? null;

if (!$taskId || !$status) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Missing task ID or status']);
    exit;
}

$userId = $_SESSION['user_id'];
$role = $_SESSION['role'];

try {
    // If employee, verify the task belongs to them before updating
    if ($role !== 'admin') {
        $empStmt = $pdo->prepare("SELECT id FROM employees WHERE user_id = ?");
        $empStmt->execute([$userId]);
        $employee = $empStmt->fetch();

        $checkStmt = $pdo->prepare("SELECT id FROM tasks WHERE id = ? AND assigned_to = ?");
        $checkStmt->execute([$taskId, $employee['id']]);
        if (!$checkStmt->fetch()) {
            http_response_code(403);
            echo json_encode(['success' => false, 'message' => 'Forbidden']);
            exit;
        }
    }

    $updateStmt = $pdo->prepare("UPDATE tasks SET status = ? WHERE id = ?");
    $updateStmt->execute([$status, $taskId]);

    // Log action
    $action = "Updated status of task ID $taskId to $status";
    $logStmt = $pdo->prepare("INSERT INTO activity_logs (user_id, action) VALUES (?, ?)");
    $logStmt->execute([$userId, $action]);

    echo json_encode(['success' => true, 'message' => 'Status updated']);
} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Server error']);
}
?>