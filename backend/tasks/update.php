<?php
require __DIR__ . '/../../db.php';
session_start();
header('Content-Type: application/json');

if ($_SERVER['REQUEST_METHOD'] !== 'PUT') {
    http_response_code(405);
    echo json_encode(['success' => false, 'message' => 'Method not allowed']);
    exit;
}

// Auth check
if (!isset($_SESSION['user_id']) || ($_SESSION['role'] ?? '') !== 'admin') {
    http_response_code(403);
    echo json_encode(['success' => false, 'message' => 'Forbidden: Admins only']);
    exit;
}

$input = json_decode(file_get_contents('php://input'), true);

$taskId = $input['id'] ?? null;
$title = $input['title'] ?? '';
$description = $input['description'] ?? '';
$assignedTo = $input['assigned_to'] ?? null;
$dueDate = $input['due_date'] ?? null;

if (!$taskId || empty($title)) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Task ID and Title are required']);
    exit;
}

try {
    $sql = "UPDATE tasks SET title = ?, description = ?, assigned_to = ?, due_date = ? WHERE id = ?";
    $stmt = $pdo->prepare($sql);
    $stmt->execute([$title, $description, $assignedTo, $dueDate, $taskId]);

    if ($stmt->rowCount() > 0) {
        // Log action
        $userId = $_SESSION['user_id'];
        $action = "Updated task ID $taskId";
        $logStmt = $pdo->prepare("INSERT INTO activity_logs (user_id, action) VALUES (?, ?)");
        $logStmt->execute([$userId, $action]);

        echo json_encode(['success' => true, 'message' => 'Task updated successfully']);
    } else {
        echo json_encode(['success' => true, 'message' => 'Task updated (or no changes made)']);
    }
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Database error: ' . $e->getMessage()]);
}
?>