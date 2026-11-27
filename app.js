"use strict";

const BOOKS_KEY = "p4.books";
const FILTER_KEY = "p4.filter";
const DRAFT_KEY = "p4.draft";
const FILTERS = ["all", "unread", "read"];

const form = document.querySelector("#book-form");
const titleInput = document.querySelector("#title");
const messagesBox = document.querySelector("#messages");
const listEl = document.querySelector("#book-list");
const filterButtons = document.querySelectorAll(".filters button");

let books = [];
let filter = "all";

function showMessages(lines, kind) {
  messagesBox.replaceChildren();
  messagesBox.className = "messages " + kind;
  if (lines.length === 0) {
    messagesBox.hidden = true;
    return;
  }
  messagesBox.hidden = false;
  lines.forEach((line) => {
    const p = document.createElement("p");
    p.textContent = line;
    messagesBox.append(p);
  });
}

function isBook(item) {
  return item !== null &&
    typeof item === "object" &&
    typeof item.id === "string" &&
    item.id.trim() !== "" &&
    typeof item.title === "string" &&
    item.title.trim() !== "" &&
    (item.status === "unread" || item.status === "read");
}

function loadBooks() {
  try {
    const raw = localStorage.getItem(BOOKS_KEY);
    if (raw === null) {
      return { books: [], warning: "" };
    }
    const data = JSON.parse(raw);
    if (!Array.isArray(data) || !data.every(isBook)) {
      throw new Error("Неверная структура списка");
    }
    const ids = data.map((book) => book.id);
    if (new Set(ids).size !== ids.length) {
      throw new Error("Повторяющиеся идентификаторы");
    }
    return { books: data, warning: "" };
  } catch (error) {
    console.warn(error);
    return {
      books: [],
      warning: "Список в хранилище повреждён. Открыт пустой список. Новая запись заменит повреждённые данные.",
    };
  }
}

function loadFilter() {
  try {
    const raw = localStorage.getItem(FILTER_KEY);
    if (FILTERS.includes(raw)) {
      return raw;
    }
  } catch (error) {
    console.warn(error);
  }
  return "all";
}

function saveBooks() {
  try {
    localStorage.setItem(BOOKS_KEY, JSON.stringify(books));
    return true;
  } catch (error) {
    console.error(error);
    showMessages(
      ["Не удалось записать список. Изменения есть на странице, но пропадут после обновления."],
      "error"
    );
    return false;
  }
}

function saveFilter() {
  try {
    localStorage.setItem(FILTER_KEY, filter);
  } catch (error) {
    console.error(error);
    showMessages(
      ["Не удалось записать выбранный фильтр. На странице он включён, но после обновления может сброситься."],
      "error"
    );
  }
}

function readDraft() {
  try {
    return sessionStorage.getItem(DRAFT_KEY) ?? "";
  } catch (error) {
    console.warn(error);
    return "";
  }
}

function saveDraft(value) {
  try {
    if (value === "") {
      sessionStorage.removeItem(DRAFT_KEY);
      return;
    }
    sessionStorage.setItem(DRAFT_KEY, value);
  } catch (error) {
    console.error(error);
    showMessages(
      ["Не удалось сохранить черновик. Текст останется в поле, пока вкладка открыта."],
      "error"
    );
  }
}

function clearDraft() {
  try {
    sessionStorage.removeItem(DRAFT_KEY);
  } catch (error) {
    console.error(error);
  }
}

function statusText(status) {
  return status === "read" ? "Прочитано" : "К прочтению";
}

function visibleBooks() {
  if (filter === "unread") {
    return books.filter((book) => book.status === "unread");
  }
  if (filter === "read") {
    return books.filter((book) => book.status === "read");
  }
  return books;
}

function emptyText() {
  if (books.length === 0) {
    return "Записей пока нет. Добавьте название.";
  }
  if (filter === "unread") {
    return "В режиме «К прочтению» записей нет.";
  }
  if (filter === "read") {
    return "В режиме «Прочитано» записей нет.";
  }
  return "Записей пока нет. Добавьте название.";
}

function updateFilterButtons() {
  filterButtons.forEach((button) => {
    const active = button.dataset.filter === filter;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", active ? "true" : "false");
  });
}

function createBookItem(book) {
  const item = document.createElement("li");

  const titleEl = document.createElement("span");
  titleEl.className = book.status === "read" ? "title read" : "title";
  titleEl.textContent = book.title;

  const statusEl = document.createElement("span");
  statusEl.className = "status";
  statusEl.textContent = statusText(book.status);

  const actions = document.createElement("div");
  actions.className = "actions";

  const toggleBtn = document.createElement("button");
  toggleBtn.type = "button";
  toggleBtn.dataset.action = "toggle";
  toggleBtn.dataset.id = book.id;
  toggleBtn.textContent = book.status === "read"
    ? "Вернуть к прочтению"
    : "Отметить прочитанным";

  const deleteBtn = document.createElement("button");
  deleteBtn.type = "button";
  deleteBtn.dataset.action = "delete";
  deleteBtn.dataset.id = book.id;
  deleteBtn.textContent = "Удалить";

  actions.append(toggleBtn, deleteBtn);
  item.append(titleEl, statusEl, actions);
  return item;
}

function render() {
  updateFilterButtons();
  listEl.replaceChildren();
  const shown = visibleBooks();
  if (shown.length === 0) {
    const empty = document.createElement("li");
    empty.className = "empty";
    empty.textContent = emptyText();
    listEl.append(empty);
    return;
  }
  shown.forEach((book) => {
    listEl.append(createBookItem(book));
  });
}

function createId() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

titleInput.addEventListener("input", () => {
  saveDraft(titleInput.value);
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const title = titleInput.value.trim();
  if (title.length === 0) {
    showMessages(["Укажите название. Пробелы по краям не считаются."], "error");
    return;
  }

  books.push({
    id: createId(),
    title: title,
    status: "unread",
  });
  titleInput.value = "";
  clearDraft();
  const saved = saveBooks();
  render();
  titleInput.focus();
  if (saved) {
    showMessages(["Запись добавлена: " + title + "."], "ok");
  }
});

filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const next = button.dataset.filter;
    if (!FILTERS.includes(next) || next === filter) {
      return;
    }
    filter = next;
    saveFilter();
    render();
  });
});

listEl.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button || !listEl.contains(button)) {
    return;
  }
  const id = button.dataset.id;
  const book = books.find((item) => item.id === id);
  if (!book) {
    return;
  }

  if (button.dataset.action === "toggle") {
    book.status = book.status === "read" ? "unread" : "read";
  } else if (button.dataset.action === "delete") {
    books = books.filter((item) => item.id !== id);
  } else {
    return;
  }

  const saved = saveBooks();
  render();
  if (saved && button.dataset.action === "delete") {
    showMessages(["Запись удалена."], "ok");
  }
});

const loaded = loadBooks();
books = loaded.books;
filter = loadFilter();
titleInput.value = readDraft();
render();
if (loaded.warning) {
  showMessages([loaded.warning], "error");
}
