"use strict";

/* ---------- State ---------- */
const STORAGE_KEY = "taskflow.tasks";
const THEME_KEY = "taskflow.theme";

let tasks = loadTasks();
let currentFilter = "all";
let searchTerm = "";
let editingId = null;

/* ---------- DOM references ---------- */
const form = document.getElementById("taskForm");
const taskInput = document.getElementById("taskInput");
const prioritySelect = document.getElementById("prioritySelect");
const dueInput = document.getElementById("dueInput");
const searchInput = document.getElementById("searchInput");
const filterButtons = document.querySelectorAll(".filter");
const taskList = document.getElementById("taskList");
const emptyState = document.getElementById("emptyState");
const itemsLeft = document.getElementById("itemsLeft");
const clearCompletedBtn = document.getElementById("clearCompleted");
const progressText = document.getElementById("progressText");
const progressPercent = document.getElementById("progressPercent");
const progressFill = document.getElementById("progressFill");
const themeToggle = document.getElementById("themeToggle");
const todayLabel = document.getElementById("todayLabel");

/* ---------- Storage ---------- */
function loadTasks() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(saved) ? saved : [];
  } catch (error) {
    return [];
  }
}

function saveTasks() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  } catch (error) {
    console.error("Could not save tasks:", error);
  }
}

/* ---------- Task actions ---------- */
function addTask(title, priority, dueDate) {
  tasks.unshift({
    id: Date.now().toString(),
    title: title.trim(),
    priority,
    dueDate: dueDate || "",
    completed: false,
  });
  update();
}

function toggleTask(id) {
  const task = tasks.find((t) => t.id === id);
  if (task) task.completed = !task.completed;
  update();
}

function deleteTask(id) {
  tasks = tasks.filter((t) => t.id !== id);
  update();
}

function renameTask(id, newTitle) {
  const title = newTitle.trim();
  const task = tasks.find((t) => t.id === id);
  if (task && title) task.title = title;
  editingId = null;
  update();
}

function clearCompleted() {
  tasks = tasks.filter((t) => !t.completed);
  update();
}

/* ---------- Helpers ---------- */
function getVisibleTasks() {
  return tasks.filter((task) => {
    const matchesFilter =
      currentFilter === "all" ||
      (currentFilter === "active" && !task.completed) ||
      (currentFilter === "completed" && task.completed);
    const matchesSearch = task.title.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesFilter && matchesSearch;
  });
}

function formatDate(isoDate) {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function isOverdue(task) {
  if (!task.dueDate || task.completed) return false;
  const today = new Date();
  const todayIso = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");
  return task.dueDate < todayIso;
}

/* ---------- Rendering ---------- */
function createTaskElement(task) {
  const li = document.createElement("li");
  li.className = `task priority-${task.priority}${task.completed ? " done" : ""}`;
  li.dataset.id = task.id;

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.checked = task.completed;
  checkbox.dataset.action = "toggle";
  checkbox.setAttribute("aria-label", `Mark "${task.title}" as done`);

  const body = document.createElement("div");
  body.className = "task-body";

  if (editingId === task.id) {
    const editInput = document.createElement("input");
    editInput.type = "text";
    editInput.className = "edit-input";
    editInput.value = task.title;
    editInput.maxLength = 120;
    editInput.dataset.action = "edit-input";
    body.appendChild(editInput);
    setTimeout(() => editInput.focus(), 0);
  } else {
    const title = document.createElement("p");
    title.className = "task-title";
    title.textContent = task.title;
    body.appendChild(title);

    const meta = document.createElement("div");
    meta.className = "task-meta";
    const priorityLabel = task.priority.charAt(0).toUpperCase() + task.priority.slice(1);
    meta.textContent = `${priorityLabel} priority`;
    if (task.dueDate) {
      const due = document.createElement("span");
      due.textContent = ` · Due ${formatDate(task.dueDate)}`;
      if (isOverdue(task)) {
        due.className = "overdue";
        due.textContent += " (overdue)";
      }
      meta.appendChild(due);
    }
    body.appendChild(meta);
  }

  const actions = document.createElement("div");
  actions.className = "task-actions";

  const editBtn = document.createElement("button");
  editBtn.type = "button";
  editBtn.dataset.action = editingId === task.id ? "save" : "edit";
  editBtn.textContent = editingId === task.id ? "Save" : "Edit";

  const deleteBtn = document.createElement("button");
  deleteBtn.type = "button";
  deleteBtn.className = "delete";
  deleteBtn.dataset.action = "delete";
  deleteBtn.textContent = "Delete";

  actions.append(editBtn, deleteBtn);
  li.append(checkbox, body, actions);
  return li;
}

function render() {
  const visible = getVisibleTasks();
  taskList.replaceChildren(...visible.map(createTaskElement));

  emptyState.hidden = visible.length > 0;
  if (!visible.length) {
    emptyState.textContent =
      tasks.length === 0
        ? "No tasks yet. Add your first task above."
        : "No tasks match your search or filter.";
  }

  const total = tasks.length;
  const done = tasks.filter((t) => t.completed).length;
  const left = total - done;
  const percent = total ? Math.round((done / total) * 100) : 0;

  itemsLeft.textContent = `${left} ${left === 1 ? "task" : "tasks"} left`;
  progressText.textContent = `${done} of ${total} tasks done`;
  progressPercent.textContent = `${percent}%`;
  progressFill.style.width = `${percent}%`;
  clearCompletedBtn.disabled = done === 0;
}

function update() {
  saveTasks();
  render();
}

/* ---------- Events ---------- */
form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!taskInput.value.trim()) return;
  addTask(taskInput.value, prioritySelect.value, dueInput.value);
  form.reset();
  prioritySelect.value = "medium";
  taskInput.focus();
});

taskList.addEventListener("click", (event) => {
  const target = event.target.closest("[data-action]");
  if (!target) return;
  const id = target.closest(".task").dataset.id;

  switch (target.dataset.action) {
    case "toggle": toggleTask(id); break;
    case "delete": deleteTask(id); break;
    case "edit": editingId = id; render(); break;
    case "save": {
      const input = target.closest(".task").querySelector(".edit-input");
      renameTask(id, input.value);
      break;
    }
  }
});

taskList.addEventListener("keydown", (event) => {
  if (event.target.dataset.action !== "edit-input") return;
  const id = event.target.closest(".task").dataset.id;
  if (event.key === "Enter") renameTask(id, event.target.value);
  if (event.key === "Escape") { editingId = null; render(); }
});

searchInput.addEventListener("input", () => {
  searchTerm = searchInput.value;
  render();
});

filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    currentFilter = button.dataset.filter;
    filterButtons.forEach((b) => b.classList.toggle("active", b === button));
    render();
  });
});

clearCompletedBtn.addEventListener("click", clearCompleted);

/* ---------- Theme ---------- */
function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
}

themeToggle.addEventListener("click", () => {
  const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
  applyTheme(next);
  try { localStorage.setItem(THEME_KEY, next); } catch (error) { /* ignore */ }
});

/* ---------- Init ---------- */
(function init() {
  let theme = null;
  try { theme = localStorage.getItem(THEME_KEY); } catch (error) { /* ignore */ }
  if (!theme) {
    theme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  applyTheme(theme);

  todayLabel.textContent = new Date().toLocaleDateString(undefined, {
    weekday: "long", day: "numeric", month: "long",
  });
  render();
})();
