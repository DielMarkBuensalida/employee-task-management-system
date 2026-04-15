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
    $pdo->beginTransaction();

    // Get the user_id associated with the employee
    $stmt = $pdo->prepare("SELECT user_id FROM employees WHERE id = ?");
    $stmt->execute([$employeeId]);
    $employee = $stmt->fetch();
    $linkedUserId = $employee ? $employee['user_id'] : null;

    // Step 1: Unassign all tasks from this employee (set assigned_to to NULL)
    $updateTasksStmt = $pdo->prepare("UPDATE tasks SET assigned_to = NULL WHERE assigned_to = ?");
    $updateTasksStmt->execute([$employeeId]);

    // Step 2: Delete the employee record
    $deleteEmployeeStmt = $pdo->prepare("DELETE FROM employees WHERE id = ?");
    $deleteEmployeeStmt->execute([$employeeId]);

    // Step 3: Delete the associated user login, if it exists
    if ($linkedUserId) {
        $deleteUserStmt = $pdo->prepare("DELETE FROM users WHERE id = ?");
        $deleteUserStmt->execute([$linkedUserId]);
    }

    // Step 4: Log the action
    $adminUserId = $_SESSION['user_id'];
    $action = "Deleted employee ID $employeeId";
    $logStmt = $pdo->prepare("INSERT INTO activity_logs (user_id, action) VALUES (?, ?)");
    $logStmt->execute([$adminUserId, $action]);

    $pdo->commit();

    echo json_encode(['success' => true, 'message' => 'Employee deleted successfully.']);
} catch (PDOException $e) {
    $pdo->rollBack();
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Database error: ' . $e->getMessage()]);
}
?>