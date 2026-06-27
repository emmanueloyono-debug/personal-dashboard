let profile = {
  firstname: "Emmanuel",
  study: "Computer Science",
  city: "Yaoundé",
  bio: "Aspiring web developer, love coding! And coding",
  extraFields: {}     
};

let tasks = [];       
let currentQuestionIndex = 0;
let quizScore = 0;
let quizQuestions = []; 
let chatHistory = [];

function saveToLocalStorage() {
  localStorage.setItem("dashboard_profile", JSON.stringify(profile));
  localStorage.setItem("dashboard_tasks", JSON.stringify(tasks));
}

function loadFromLocalStorage() {
  const savedProfile = localStorage.getItem("dashboard_profile");
  if (savedProfile) {
    profile = JSON.parse(savedProfile);
  }
  const savedTasks = localStorage.getItem("dashboard_tasks");
  if (savedTasks) {
    tasks = JSON.parse(savedTasks);
  }
}

// ── Groq API – key is stored here in the source file ──────────────────
const GROQ_API_KEY = ""; 

// Global API Caller for Groq
async function callGroq(messages, jsonMode = false, loadingEl = null) {
  if (loadingEl) {
    loadingEl.classList.add("ai-loading");
    loadingEl.disabled = true;
  }

  try {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${GROQ_API_KEY}`
      },
      body: JSON.stringify({
        model: "llama-3.1-8b-instant",
        messages: messages,
        response_format: jsonMode ? { type: "json_object" } : { type: "text" },
        temperature: 0.7
      })
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.error?.message || `HTTP error! Status: ${response.status}`);
    }

    const data = await response.json();
    return data.choices[0].message.content;
  } catch (error) {
    console.error("Groq API Error:", error);
    alert(`AI Error: ${error.message}`);
    throw error;
  } finally {
    if (loadingEl) {
      loadingEl.classList.remove("ai-loading");
      loadingEl.disabled = false;
    }
  }
}

// PROFILE CARD
function renderProfileCard() {
  const container = document.getElementById("profileCard");
  let html = `<div class="profile-display">
    <p><strong><i class="bi bi-person"></i> Name:</strong> ${escapeHtml(profile.firstname)}</p>
    <p><strong><i class="bi bi-book"></i> Study:</strong> ${escapeHtml(profile.study)}</p>
    <p><strong><i class="bi bi-geo-alt"></i> City:</strong> ${escapeHtml(profile.city)}</p>
    <p><strong><i class="bi bi-chat"></i> Bio:</strong> ${escapeHtml(profile.bio)}</p>`;

  for (let [key, value] of Object.entries(profile.extraFields)) {
    html += `<p><strong>${escapeHtml(key)}:</strong> ${escapeHtml(value)}</p>`;
  }
  html += `</div>`;
  container.innerHTML = html;
}

function openEditPanel() {
  const panel = document.getElementById("editProfilePanel");
  document.getElementById("editFirstname").value = profile.firstname;
  document.getElementById("editStudy").value = profile.study;
  document.getElementById("editCity").value = profile.city;
  document.getElementById("editBio").value = profile.bio;
  
  const editorDiv = document.getElementById("customFieldsEditor");
  editorDiv.innerHTML = "<h4>Existing custom fields</h4>";
  for (let [key, value] of Object.entries(profile.extraFields)) {
    const fieldDiv = document.createElement("div");
    fieldDiv.innerHTML = `<label>${escapeHtml(key)}: <input type="text" data-key="${key}" class="editCustomValue" value="${escapeHtml(value)}"></label>
                           <button class="removeCustomFieldBtn" data-key="${key}">Remove</button>`;
    editorDiv.appendChild(fieldDiv);
  }
  
  const addNewDiv = document.createElement("div");
  addNewDiv.innerHTML = `<hr><label>New field name: <input id="newFieldKey" placeholder="e.g., hobby"></label>
                         <label>Value: <input id="newFieldValue"></label>
                         <button id="addNewCustomFieldBtn">➕ Add new field</button>`;

  editorDiv.appendChild(addNewDiv);
  panel.style.display = "block";
  
  document.querySelectorAll(".removeCustomFieldBtn").forEach(btn => {
    btn.addEventListener("click", () => {
      const key = btn.getAttribute("data-key");
      delete profile.extraFields[key];
      openEditPanel();   
      renderProfileCard();
      saveToLocalStorage();
    });
  });

  const addNewBtn = document.getElementById("addNewCustomFieldBtn");
  if (addNewBtn) {
    addNewBtn.onclick = () => {
      const newKey = document.getElementById("newFieldKey").value.trim();
      const newVal = document.getElementById("newFieldValue").value.trim();
      if (newKey !== "") {
        profile.extraFields[newKey] = newVal;
        openEditPanel();  
        renderProfileCard();
        saveToLocalStorage();
      }
    };
  }
  
  document.querySelectorAll(".editCustomValue").forEach(input => {
    input.addEventListener("change", () => {
      const key = input.getAttribute("data-key");
      profile.extraFields[key] = input.value;
      saveToLocalStorage();
    });
  });
}

function saveProfileChanges() {
  profile.firstname = document.getElementById("editFirstname").value.trim() || "Anonymous";
  profile.study = document.getElementById("editStudy").value.trim() || "Unknown";
  profile.city = document.getElementById("editCity").value.trim() || "Unknown";
  profile.bio = document.getElementById("editBio").value.trim() || "";
  
  renderProfileCard();
  document.getElementById("editProfilePanel").style.display = "none";
  saveToLocalStorage();
}

function cancelEdit() {
  document.getElementById("editProfilePanel").style.display = "none";
}

// AI Bio Optimizer
async function optimizeBioWithAI() {
  const currentBio = document.getElementById("editBio").value.trim();
  const name = document.getElementById("editFirstname").value.trim() || profile.firstname;
  const study = document.getElementById("editStudy").value.trim() || profile.study;
  const city = document.getElementById("editCity").value.trim() || profile.city;

  const btn = document.getElementById("optimizeBioBtn");

  const prompt = [
    {
      role: "system",
      content: "You are a professional resume writer. Write a short, highly professional, and modern bio (max 2 sentences) based on the user's name, study, city, and draft bio. Output only the optimized bio text without quotes or preamble."
    },
    {
      role: "user",
      content: `Name: ${name}\nStudy: ${study}\nCity: ${city}\nDraft Bio: ${currentBio}`
    }
  ];

  try {
    const optimized = await callGroq(prompt, false, btn);
    if (optimized) {
      document.getElementById("editBio").value = optimized.trim();
    }
  } catch (err) {
    console.error(err);
  }
}

// TO-DO LIST 
function renderTodoList() {
  const listContainer = document.getElementById("todoList");
  if (!listContainer) return;
  let html = "";
  tasks.forEach((task, idx) => {
    const doneClass = task.done ? "done" : "";
    const checkedAttr = task.done ? "checked" : "";
    html += `<li class="todo-item ${doneClass}" data-index="${idx}">
      <input type="checkbox" class="todo-checkbox" ${checkedAttr} data-index="${idx}">
      <span>${escapeHtml(task.text)}</span>
      <div class="todo-actions">
        <button class="ai-suggest-todo" data-index="${idx}" title="Break down with Grok AI"><i class="bi bi-magic"></i></button>
        <button class="delete-todo" data-index="${idx}"><i class="bi bi-trash3"></i></button>
      </div>
    </li>`;
  });
  listContainer.innerHTML = html || `<li class="todo-empty"><i class="bi bi-inbox"></i>No tasks yet. Add one above!</li>`;

  const remaining = tasks.filter(t => !t.done).length;
  document.getElementById("remainingCounter").innerHTML = `Remaining: ${remaining}`;

  document.querySelectorAll(".todo-checkbox").forEach(cb => {
    cb.addEventListener("change", () => {
      const idx = parseInt(cb.getAttribute("data-index"));
      tasks[idx].done = cb.checked;
      renderTodoList();
      saveToLocalStorage();
    });
  });

  document.querySelectorAll(".delete-todo").forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.getAttribute("data-index"));
      tasks.splice(idx, 1);
      renderTodoList();
      saveToLocalStorage();
    });
  });

  document.querySelectorAll(".ai-suggest-todo").forEach(btn => {
    btn.addEventListener("click", async () => {
      const idx = parseInt(btn.getAttribute("data-index"));
      const parentTask = tasks[idx];
      
      const prompt = [
        {
          role: "system",
          content: "You are a productivity coach. Break down the user's task into exactly 3 to 5 small, actionable subtasks. You must output ONLY a JSON object containing an array of strings in a key named 'subtasks'. Do not wrap the JSON output in markdown block indicators."
        },
        {
          role: "user",
          content: `Task to break down: "${parentTask.text}"`
        }
      ];

      try {
        const responseText = await callGroq(prompt, true, btn);
        const parsed = JSON.parse(responseText);
        if (parsed && Array.isArray(parsed.subtasks)) {
          // Insert subtasks right after the parent task
          const subtasksToAdd = parsed.subtasks.map(t => ({ text: `↳ ${t}`, done: false }));
          tasks.splice(idx + 1, 0, ...subtasksToAdd);
          renderTodoList();
          saveToLocalStorage();
        }
      } catch (err) {
        console.error(err);
      }
    });
  });
}

function addNewTask() {
  const input = document.getElementById("newTaskInput");
  const text = input.value.trim();
  if (text === "") return;
  tasks.push({ text: text, done: false });
  input.value = "";
  renderTodoList();
  saveToLocalStorage();
}

// QUIZ 
function initQuiz() {
  quizQuestions = [
    { text: "What does HTML stand for?", answers: ["Hyper Text Markup Language", "Home Tool Markup Language", "Hyperlinks and Text Markup", "Hot Mail"], correct: 0 },
    { text: "Which CSS property changes the background color?", answers: ["bgcolor", "background-color", "color", "background"], correct: 1 },
    { text: "How do you write a function in JavaScript?", answers: ["function:myFunction()", "def myFunction()", "function myFunction()", "create myFunction()"], correct: 2 },
    { text: "Which HTML tag is used to link an external JavaScript file?", answers: ["<js>", "<script>", "<javascript>", "<link>"], correct: 1 },
    { text: "What does 'DOM' stand for?", answers: ["Document Object Model", "Data Object Model", "Document Oriented Model", "Display Object Management"], correct: 0 }
  ];
  currentQuestionIndex = 0;
  quizScore = 0;
  updateQuizUI();
}

function updateQuizUI() {
  const oldFeedback = document.getElementById("quizFeedback");
  if (oldFeedback) oldFeedback.remove();

  if (currentQuestionIndex >= quizQuestions.length) {
    document.getElementById("quizQuestion").innerHTML = `<h3>Quiz completed!</h3><p>Your final score: ${quizScore}/${quizQuestions.length}</p>`;
    document.getElementById("quizAnswers").innerHTML = "";
    document.getElementById("nextQuizBtn").style.display = "none";
    document.getElementById("restartQuizBtn").style.display = "inline-block";
    document.getElementById("quizProgress").innerText = `Finished!`;
    document.getElementById("quizScore").innerHTML = `Final score: ${quizScore} / ${quizQuestions.length}`;
    return;
  }

  const q = quizQuestions[currentQuestionIndex];
  document.getElementById("quizProgress").innerText = `Question ${currentQuestionIndex + 1} / ${quizQuestions.length}`;
  document.getElementById("quizQuestion").innerHTML = `<strong>${escapeHtml(q.text)}</strong>`;
  let answersHtml = "";
  q.answers.forEach((ans, idx) => {
    answersHtml += `<button class="quiz-answer-btn" data-ans-index="${idx}">${escapeHtml(ans)}</button>`;
  });
  document.getElementById("quizAnswers").innerHTML = answersHtml;
  document.getElementById("quizScore").innerHTML = `Score: ${quizScore} / ${quizQuestions.length}`;
  document.getElementById("nextQuizBtn").disabled = true;
  document.getElementById("nextQuizBtn").style.display = "inline-block";
  document.getElementById("restartQuizBtn").style.display = "none";

  document.querySelectorAll(".quiz-answer-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const selectedIdx = parseInt(btn.getAttribute("data-ans-index"));
      const isCorrect = (selectedIdx === q.correct);
      if (isCorrect) quizScore++;

      const allBtns = document.querySelectorAll(".quiz-answer-btn");
      allBtns.forEach(b => b.disabled = true);

      btn.classList.add(isCorrect ? "correct" : "wrong");
      allBtns[q.correct].classList.add("correct");
      document.getElementById("nextQuizBtn").disabled = false;

      let feedbackDiv = document.getElementById("quizFeedback");
      if (!feedbackDiv) {
        feedbackDiv = document.createElement("p");
        feedbackDiv.id = "quizFeedback";
        document.getElementById("quizAnswers").after(feedbackDiv);
      }
      feedbackDiv.className = `quiz-feedback ${isCorrect ? "correct" : "wrong"}`;
      feedbackDiv.textContent = isCorrect ? "✓ Correct!" : `✗ Wrong — the answer was: ${q.answers[q.correct]}`;
      document.getElementById("quizScore").innerHTML = `Score: ${quizScore} / ${quizQuestions.length}`;
    });
  });
}

function nextQuestion() {
  if (currentQuestionIndex < quizQuestions.length) {
    currentQuestionIndex++;
    updateQuizUI();
  }
}

function restartQuiz() {
  currentQuestionIndex = 0;
  quizScore = 0;
  updateQuizUI();
}

// Generate Quiz with DeepSeek AI
async function generateAIQuiz() {
  const topicInput = document.getElementById("quizTopicInput");
  const topic = topicInput.value.trim() || "Web Development";
  const btn = document.getElementById("generateQuizBtn");

  const prompt = [
    {
      role: "system",
      content: "You are a professional instructor. Generate a challenging 5-question multiple choice quiz on the requested topic. You must output ONLY a valid JSON object with a key 'questions' containing an array of exactly 5 question objects. Each question object must have 'text' (string), 'answers' (array of 4 strings), and 'correct' (integer index 0-3). Do not output markdown code blocks."
    },
    {
      role: "user",
      content: `Generate a quiz about: "${topic}"`
    }
  ];

  try {
    const responseText = await callGroq(prompt, true, btn);
    const parsed = JSON.parse(responseText);
    if (parsed && Array.isArray(parsed.questions) && parsed.questions.length === 5) {
      quizQuestions = parsed.questions;
      currentQuestionIndex = 0;
      quizScore = 0;
      updateQuizUI();
      topicInput.value = "";
    } else {
      alert("AI failed to generate a valid quiz. Please try again.");
    }
  } catch (err) {
    console.error(err);
  }
}

// Password Generator
function generatePassword() {
  const length = parseInt(document.getElementById("pwLength").value);
  const includeUpper = document.getElementById("includeUpper").checked;
  const includeLower = document.getElementById("includeLower").checked;
  const includeDigits = document.getElementById("includeDigits").checked;
  const includeSymbols = document.getElementById("includeSymbols").checked;

  let charset = "";
  if (includeUpper) charset += "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  if (includeLower) charset += "abcdefghijklmnopqrstuvwxyz";
  if (includeDigits) charset += "0123456789";
  if (includeSymbols) charset += "!@#$%^&*()_+";

  if (charset === "") {
    document.getElementById("generatedPassword").innerHTML = "Select at least one character type!";
    return;
  }

  let password = "";
  for (let i = 0; i < length; i++) {
    const randomIndex = Math.floor(Math.random() * charset.length);
    password += charset[randomIndex];
  }
  document.getElementById("generatedPassword").textContent = password;

  let strength = "weak";
  let typesCount = [includeUpper, includeLower, includeDigits, includeSymbols].filter(Boolean).length;
  if (length >= 12 && typesCount >= 3) strength = "strong";
  else if (length >= 8 && typesCount >= 2) strength = "medium";
  const strengthDiv = document.getElementById("strengthIndicator");
  strengthDiv.textContent = `Strength: ${strength}`;
  strengthDiv.className = `strength ${strength}`;
}

// Dark Mode
function initDarkMode() {
  const saved = localStorage.getItem("dashboard_darkmode");
  if (saved === "true") {
    document.body.classList.add("dark-mode");
  }
  const toggleBtn = document.getElementById("darkModeToggle");
  updateDarkModeIcon(toggleBtn);
  toggleBtn.addEventListener("click", () => {
    document.body.classList.toggle("dark-mode");
    const isDark = document.body.classList.contains("dark-mode");
    localStorage.setItem("dashboard_darkmode", isDark);
    updateDarkModeIcon(toggleBtn);
  });
}

function updateDarkModeIcon(btn) {
  const isDark = document.body.classList.contains("dark-mode");
  btn.innerHTML = isDark ? '<i class="bi bi-sun-fill"></i>' : '<i class="bi bi-moon-fill"></i>';
}

// (API key management removed — key is hardcoded as GROK_API_KEY above)

// Chatbot Logic
function toggleChatBox() {
  const chatBox = document.getElementById("chatBox");
  chatBox.style.display = chatBox.style.display === "none" ? "flex" : "none";
}

async function sendChatMessage() {
  const input = document.getElementById("chatInput");
  const messageText = input.value.trim();
  if (messageText === "") return;

  appendChatMessage(messageText, "user");
  input.value = "";

  const systemMessage = {
    role: "system",
    content: `You are a friendly, helpful AI coding assistant built into the personal dashboard of Emmanuel.
    Context about the user:
    Name: ${profile.firstname}
    Field of Study: ${profile.study}
    City: ${profile.city}
    Bio: ${profile.bio}
    Custom fields: ${JSON.stringify(profile.extraFields)}
    Current Tasks: ${JSON.stringify(tasks.map(t => t.text))}

    Please reply in a supportive, concise, and helpful developer tone.`
  };

  const messages = [
    systemMessage,
    ...chatHistory.slice(-10), // Send last 10 messages for conversation context
    { role: "user", content: messageText }
  ];

  const loadingMsg = appendChatMessage("Typing...", "ai loading-indicator");

  try {
    const reply = await callGroq(messages, false, null);
    loadingMsg.remove();
    appendChatMessage(reply, "ai");
    chatHistory.push({ role: "user", content: messageText });
    chatHistory.push({ role: "assistant", content: reply });
  } catch (err) {
    loadingMsg.remove();
    appendChatMessage("Sorry, I encountered an error. Please check that your GROQ_API_KEY in script.js is valid.", "ai");
  }
}

function appendChatMessage(text, sender) {
  const container = document.getElementById("chatMessages");
  const msgDiv = document.createElement("div");
  msgDiv.className = `chat-message ${sender}`;
  msgDiv.textContent = text;
  container.appendChild(msgDiv);
  container.scrollTop = container.scrollHeight;
  return msgDiv;
}

// HTML Helper
function escapeHtml(str) {
  if (!str) return "";
  return str.replace(/[&<>]/g, function (m) {
    if (m === '&') return '&amp;';
    if (m === '<') return '&lt;';
    if (m === '>') return '&gt;';
    return m;
  }).replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, function (c) {
    return c;
  });
}

// Initialization
window.addEventListener("DOMContentLoaded", () => {
  loadFromLocalStorage();
  renderProfileCard();
  renderTodoList();
  initQuiz();
  generatePassword();
  initDarkMode();

  // (Settings modal removed — API key is hardcoded in GROK_API_KEY)

  // Profile Editor listeners
  document.getElementById("editProfileBtn").addEventListener("click", openEditPanel);
  document.getElementById("optimizeBioBtn").addEventListener("click", optimizeBioWithAI);

  const addFieldInline = document.getElementById("addFieldInline");
  document.getElementById("addFieldBtn").addEventListener("click", () => {
    addFieldInline.style.display = addFieldInline.style.display === "none" ? "block" : "none";
  });
  
  document.getElementById("confirmAddFieldBtn").addEventListener("click", () => {
    const key = document.getElementById("inlineFieldKey").value.trim();
    const val = document.getElementById("inlineFieldValue").value.trim();
    if (key !== "") {
      profile.extraFields[key] = val;
      renderProfileCard();
      saveToLocalStorage();
      document.getElementById("inlineFieldKey").value = "";
      document.getElementById("inlineFieldValue").value = "";
      addFieldInline.style.display = "none";
    }
  });

  document.getElementById("cancelAddFieldBtn").addEventListener("click", () => {
    addFieldInline.style.display = "none";
  });
  document.getElementById("saveProfileBtn").addEventListener("click", saveProfileChanges);
  document.getElementById("cancelEditBtn").addEventListener("click", cancelEdit);

  // Todo listeners
  document.getElementById("addTaskBtn").addEventListener("click", addNewTask);
  document.getElementById("newTaskInput").addEventListener("keypress", (e) => { if (e.key === "Enter") addNewTask(); });

  // Quiz listeners
  document.getElementById("nextQuizBtn").addEventListener("click", nextQuestion);
  document.getElementById("restartQuizBtn").addEventListener("click", restartQuiz);
  document.getElementById("generateQuizBtn").addEventListener("click", generateAIQuiz);
  document.getElementById("quizTopicInput").addEventListener("keypress", (e) => { if (e.key === "Enter") generateAIQuiz(); });

  // Password Generator listeners
  document.getElementById("pwLength").addEventListener("input", (e) => {
    document.getElementById("lengthValue").innerText = e.target.value;
    generatePassword();
  });
  document.getElementById("generatePwBtn").addEventListener("click", generatePassword);
  document.querySelectorAll("#includeUpper, #includeLower, #includeDigits, #includeSymbols").forEach(cb => {
    cb.addEventListener("change", generatePassword);
  });
  
  document.getElementById("copyPwBtn").addEventListener("click", () => {
    const pw = document.getElementById("generatedPassword").textContent;
    if (!pw) return;
    navigator.clipboard.writeText(pw).then(() => {
      const btn = document.getElementById("copyPwBtn");
      btn.classList.add("copied");
      btn.innerHTML = '<i class="bi bi-check-lg"></i>';
      setTimeout(() => {
        btn.classList.remove("copied");
        btn.innerHTML = '<i class="bi bi-clipboard"></i>';
      }, 1500);
    });
  });

  // Chatbot Event Listeners
  document.getElementById("chatToggle").addEventListener("click", toggleChatBox);
  document.getElementById("closeChat").addEventListener("click", toggleChatBox);
  document.getElementById("sendChatBtn").addEventListener("click", sendChatMessage);
  document.getElementById("chatInput").addEventListener("keypress", (e) => {
    if (e.key === "Enter") sendChatMessage();
  });
});