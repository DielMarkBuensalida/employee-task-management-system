<?php
require __DIR__ . '/../../db.php';

header('Content-Type: application/json');
session_start();

// 1. Auth Check
if (!isset($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['success' => false, 'message' => 'Unauthorized']);
    exit;
}

$userId = $_SESSION['user_id'];
$role = $_SESSION['role'] ?? 'employee';

// Pagination Params
$page = isset($_GET['page']) ? (int)$_GET['page'] : 1;
$limit = isset($_GET['limit']) ? (int)$_GET['limit'] : 6;
$offset = ($page - 1) * $limit;

// 2. Build Query
$sql = "SELECT t.*, e.first_name, e.last_name 
        FROM tasks t 
        LEFT JOIN employees e ON t.assigned_to = e.id";
$params = [];
$whereClauses = [];

// Role-based filtering: Employees only see their own tasks
if ($role !== 'admin') {
    $empStmt = $pdo->prepare("SELECT id FROM employees WHERE user_id = ?");
    $empStmt->execute([$userId]);
    $employee = $empStmt->fetch(PDO::FETCH_ASSOC);
    
    if (!$employee) {
        echo json_encode(['tasks' => [], 'total' => 0]);
        exit;
    }
    
    $whereClauses[] = "t.assigned_to = ?";
    $params[] = $employee['id'];
}

// Search filter
if (!empty($_GET['search'])) {
    $whereClauses[] = "(t.title LIKE ? OR t.description LIKE ?)";
    $searchTerm = '%' . $_GET['search'] . '%';
    $params[] = $searchTerm;
    $params[] = $searchTerm;
}

// Status filter
if (!empty($_GET['status'])) {
    $whereClauses[] = "t.status = ?";
    $params[] = $_GET['status'];
}

if (!empty($whereClauses)) {
    $sql .= " WHERE " . implode(' AND ', $whereClauses);
}

// 3. Get Total Count (for pagination)
$countSql = "SELECT COUNT(*) FROM tasks t LEFT JOIN employees e ON t.assigned_to = e.id";
if (!empty($whereClauses)) {
    $countSql .= " WHERE " . implode(' AND ', $whereClauses);
}

try {
    $countStmt = $pdo->prepare($countSql);
    $countStmt->execute($params);
    $totalTasks = $countStmt->fetchColumn();

    // 4. Fetch Paged Data
    $sql .= " ORDER BY t.due_date ASC LIMIT $limit OFFSET $offset";

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $tasks = $stmt->fetchAll(PDO::FETCH_ASSOC);
    
    echo json_encode(['success' => true, 'tasks' => $tasks, 'total' => $totalTasks, 'page' => $page, 'totalPages' => ceil($totalTasks / $limit)]);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Database error']);
}
?>