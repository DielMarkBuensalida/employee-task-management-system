<?php
require __DIR__ . '/../../db.php';
session_start();
header('Content-Type: application/json');

if ($_SERVER['REQUEST_METHOD'] !== 'DELETE') {
    http_response_code(405);
    echo json_encode(['success' => false, 'message' => 'Method not allowed']);
    exit;
}

if (!isset($_SESSION['user_id']) || ($_SESSION['role'] ?? '') !== 'admin') {
    http_response_code(403);
    echo json_encode(['success' => false, 'message' => 'Forbidden: Admins only']);
    exit;
}

$input = json_decode(file_get_contents('php://input'), true);
$taskId = $input['id'] ?? null;

if (!$taskId) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Task ID required']);
    exit;
}

try {
    $stmt = $pdo->prepare("DELETE FROM tasks WHERE id = ?");
    $stmt->execute([$taskId]);
    
    if ($stmt->rowCount() > 0) {
        // Log action
        $userId = $_SESSION['user_id'];
        $action = "Deleted task ID $taskId";
        $logStmt = $pdo->prepare("INSERT INTO activity_logs (user_id, action) VALUES (?, ?)");
        $logStmt->execute([$userId, $action]);

        echo json_encode(['success' => true, 'message' => 'Task deleted successfully']);
    } else {
        http_response_code(404);
        echo json_encode(['success' => false, 'message' => 'Task not found']);
    }
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Database error']);
}
?>