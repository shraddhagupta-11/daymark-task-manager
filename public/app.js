const API = "/api/tasks";
let tasks = [];
let currentFilter = "all";
let editingId = null;

const $ = (id) => document.getElementById(id);
const modal = $("taskModal");
const form = $("taskForm");

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  })[char]);
}
function prettyDate(date) {
  if (!date) return "No due date";
  return new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}
function isOverdue(task) {
  return task.due_date && task.due_date < new Date().toISOString().slice(0, 10) && task.status !== "completed";
}
function toast(message) {
  const el = $("toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove("show"), 2500);
}
async function request(url, options = {}) {
  const response = await fetch(url, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Something went wrong. Please try again.");
  return data;
}
async function loadTasks() {
  try {
    tasks = await request(API);
    render();
  } catch (error) {
    $("taskList").innerHTML = `<div class="empty-state"><strong>Couldn't load tasks</strong><p>${escapeHtml(error.message)}</p></div>`;
  }
}
function render() {
  const counts = {
    all: tasks.length,
    pending: tasks.filter(t => t.status === "pending").length,
    progress: tasks.filter(t => t.status === "in-progress").length,
    completed: tasks.filter(t => t.status === "completed").length,
    due: tasks.filter(t => t.due_date === new Date().toISOString().slice(0, 10) && t.status !== "completed").length
  };
  $("allCount").textContent = counts.all;
  $("pendingCount").textContent = counts.pending;
  $("progressCount").textContent = counts.progress;
  $("completedCount").textContent = counts.completed;
  $("totalStat").textContent = counts.all;
  $("progressStat").textContent = counts.progress;
  $("doneStat").textContent = counts.completed;
  $("dueStat").textContent = counts.due;

  const titles = { all: "All tasks", pending: "To do", "in-progress": "In progress", completed: "Completed" };
  $("listTitle").textContent = titles[currentFilter];
  $("listSubtitle").textContent = currentFilter === "all" ? "Your tasks, all in one place." : `Tasks marked as ${titles[currentFilter].toLowerCase()}.`;

  let visible = tasks.filter(t => currentFilter === "all" || t.status === currentFilter);
  const query = $("searchInput").value.trim().toLowerCase();
  if (query) visible = visible.filter(t => `${t.title} ${t.description}`.toLowerCase().includes(query));
  const sort = $("sortSelect").value;
  if (sort === "newest") visible.sort((a,b) => b.id - a.id);
  if (sort === "priority") visible.sort((a,b) => ({high:0,medium:1,low:2}[a.priority] - {high:0,medium:1,low:2}[b.priority]));
  if (sort === "date") visible.sort((a,b) => (a.due_date || "9999").localeCompare(b.due_date || "9999"));

  $("listCount").textContent = `${visible.length} ${visible.length === 1 ? "task" : "tasks"}`;
  if (!visible.length) {
    $("taskList").innerHTML = `<div class="empty-state"><div class="empty-icon">✳</div><strong>${query ? "No matching tasks" : "Nothing on your list yet"}</strong><p>${query ? "Try another search term." : "Add a task to get your day moving."}</p></div>`;
    return;
  }
  $("taskList").innerHTML = visible.map(task => `
    <article class="task-row">
      <button class="task-check ${task.status === "completed" ? "done" : ""}" data-action="toggle" data-id="${task.id}" aria-label="Toggle task status">${task.status === "completed" ? "✓" : ""}</button>
      <div class="task-main">
        <div class="task-title ${task.status === "completed" ? "is-done" : ""}">${escapeHtml(task.title)}</div>
        ${task.description ? `<div class="task-description">${escapeHtml(task.description)}</div>` : ""}
      </div>
      <span class="task-date ${isOverdue(task) ? "overdue" : ""}">${isOverdue(task) ? "Overdue · " : ""}${prettyDate(task.due_date)}</span>
      <span class="priority ${task.priority}">${task.priority[0].toUpperCase()+task.priority.slice(1)}</span>
      <div class="task-actions">
        <button class="task-action" data-action="edit" data-id="${task.id}" aria-label="Edit task">✎</button>
        <button class="task-action" data-action="delete" data-id="${task.id}" aria-label="Delete task">⌫</button>
      </div>
    </article>`).join("");
}
function openModal(task = null) {
  editingId = task ? task.id : null;
  form.reset();
  $("modalTitle").textContent = task ? "Edit task" : "Create a task";
  $("saveTaskBtn").textContent = task ? "Save changes" : "Save task";
  $("taskTitle").value = task?.title || "";
  $("taskDescription").value = task?.description || "";
  $("taskDate").value = task?.due_date || "";
  $("taskPriority").value = task?.priority || "medium";
  $("taskStatus").value = task?.status || "pending";
  $("formError").textContent = "";
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
  setTimeout(() => $("taskTitle").focus(), 50);
}
function closeModal() {
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
  editingId = null;
}
$("addTaskBtn").addEventListener("click", () => openModal());
$("closeModal").addEventListener("click", closeModal);
$("cancelModal").addEventListener("click", closeModal);
modal.addEventListener("click", e => { if (e.target === modal) closeModal(); });
document.addEventListener("keydown", e => { if (e.key === "Escape") closeModal(); });

form.addEventListener("submit", async e => {
  e.preventDefault();
  const payload = {
    title: $("taskTitle").value.trim(),
    description: $("taskDescription").value.trim(),
    dueDate: $("taskDate").value,
    priority: $("taskPriority").value,
    status: $("taskStatus").value
  };
  if (!payload.title) { $("formError").textContent = "A task title is required."; return; }
  try {
    if (editingId) {
      await request(`${API}/${editingId}`, { method: "PUT", body: JSON.stringify(payload) });
      toast("Task updated successfully.");
    } else {
      await request(API, { method: "POST", body: JSON.stringify(payload) });
      toast("Task created successfully.");
    }
    closeModal();
    await loadTasks();
  } catch (error) {
    $("formError").textContent = error.message;
  }
});

$("taskList").addEventListener("click", async e => {
  const button = e.target.closest("[data-action]");
  if (!button) return;
  const id = Number(button.dataset.id);
  const task = tasks.find(t => t.id === id);
  if (!task) return;
  const action = button.dataset.action;
  try {
    if (action === "edit") openModal(task);
    if (action === "delete" && confirm(`Delete "${task.title}"? This cannot be undone.`)) {
      await request(`${API}/${id}`, { method: "DELETE" });
      toast("Task deleted.");
      await loadTasks();
    }
    if (action === "toggle") {
      const status = task.status === "completed" ? "pending" : "completed";
      await request(`${API}/${id}`, {
        method: "PUT",
        body: JSON.stringify({ title: task.title, description: task.description, dueDate: task.due_date || "", priority: task.priority, status })
      });
      toast(status === "completed" ? "Nice work — task completed!" : "Task moved back to To do.");
      await loadTasks();
    }
  } catch (error) { toast(error.message); }
});

document.querySelectorAll(".nav-item").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".nav-item").forEach(item => item.classList.remove("active"));
    button.classList.add("active");
    currentFilter = button.dataset.filter;
    render();
  });
});
$("searchInput").addEventListener("input", render);
$("sortSelect").addEventListener("change", render);
$("todayLabel").textContent = new Date().toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
loadTasks();
