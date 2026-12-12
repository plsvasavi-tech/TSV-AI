
"use strict";

// ==========================================
// TSV AI - FRONTEND JAVASCRIPT
// Think smarter. Do more.
// ==========================================


// 1. GET HTML ELEMENTS

const messagesContainer = document.getElementById("messages");
const welcomeSection = document.getElementById("welcomeSection");

const chatForm = document.getElementById("chatForm");
const messageInput = document.getElementById("messageInput");
const sendBtn = document.getElementById("sendBtn");

const chatModeBtn = document.getElementById("chatModeBtn");
const agentModeBtn = document.getElementById("agentModeBtn");
const modeHint = document.getElementById("modeHint");

const agentProgress = document.getElementById("agentProgress");
const progressSteps = document.getElementById("progressSteps");

const chatNav = document.getElementById("chatNav");
const agentNav = document.getElementById("agentNav");
const historyNav = document.getElementById("historyNav");
const newChatBtn = document.getElementById("newChatBtn");

const darkThemeBtn = document.getElementById("darkThemeBtn");
const lightThemeBtn = document.getElementById("lightThemeBtn");
const themeLabel = document.getElementById("themeLabel");


// 2. APPLICATION STATE

let currentMode = "chat";
let conversation = [];
let isLoading = false;
let thinkingMessage = null;

const API_BASE = "";


// 3. TSV AI IDENTITY PROTECTION

const TSV_AI_INTRO =
    "Hello! I'm TSV AI, your personal AI assistant. 💜\n\n" +
    "I can help you with research, coding, writing, " +
    "learning, planning, problem-solving, and everyday tasks.\n\n" +
    "**Think smarter. Do more.**";


function isIdentityQuestion(message) {
    const text = String(message || "").trim().toLowerCase();

    const patterns = [
        /\bwho are you\b/,
        /\bwhat are you\b/,
        /\bwhat is your name\b/,
        /\bwho am i talking to\b/,
        /\bintroduce yourself\b/,
        /\btell me your name\b/,
        /\byour identity\b/
    ];

    return patterns.some(pattern => pattern.test(text));
}


function normalizeTSVIdentity(reply, userMessage = "") {
    const answer = String(reply || "").trim();

    // Give TSV AI's official introduction for identity questions.
    if (isIdentityQuestion(userMessage)) {
        return TSV_AI_INTRO;
    }

    // Replace common Gemini self-introductions.
    const identityPatterns = [
        /^\s*(hello[!,.\s]*)?(i am|i'm|my name is)\s+(google\s+)?gemini\b/i,
        /^\s*(i am|i'm)\s+a\s+large language model\s+(built|created|developed)\s+by\s+google\b/i,
        /^\s*as\s+(an?\s+)?(ai|artificial intelligence)\s+(language\s+)?model\s+(developed|created|built)\s+by\s+google\b/i,
        /^\s*i am\s+google's\s+ai\s+assistant\b/i,
        /^\s*i'm\s+google's\s+ai\s+assistant\b/i
    ];

    if (identityPatterns.some(pattern => pattern.test(answer))) {
        return TSV_AI_INTRO;
    }

    return answer;
}


// 4. THEME MANAGEMENT

function setTheme(theme) {
    const selectedTheme = theme === "light" ? "light" : "dark";

    document.body.dataset.theme = selectedTheme;

    try {
        localStorage.setItem("tsvTheme", selectedTheme);
    } catch (error) {
        console.warn("Theme preference could not be saved.");
    }

    darkThemeBtn?.classList.toggle("active", selectedTheme === "dark");
    lightThemeBtn?.classList.toggle("active", selectedTheme === "light");

    if (themeLabel) {
        themeLabel.textContent =
            selectedTheme === "dark" ? "Dark" : "Light";
    }
}

let savedTheme = "dark";

try {
    savedTheme = localStorage.getItem("tsvTheme") || "dark";
} catch (error) {
    console.warn("Could not read saved theme.");
}

setTheme(savedTheme);

darkThemeBtn?.addEventListener("click", () => setTheme("dark"));
lightThemeBtn?.addEventListener("click", () => setTheme("light"));


// 5. CHAT AND AGENT MODE

function setMode(mode) {
    currentMode = mode === "agent" ? "agent" : "chat";

    chatModeBtn?.classList.toggle("active", currentMode === "chat");
    agentModeBtn?.classList.toggle("active", currentMode === "agent");

    chatNav?.classList.toggle("active", currentMode === "chat");
    agentNav?.classList.toggle("active", currentMode === "agent");

    if (modeHint) {
        modeHint.textContent = currentMode === "chat"
            ? "Ask questions and explore ideas"
            : "Give a task and let TSV AI work on it";
    }

    if (messageInput) {
        messageInput.placeholder = currentMode === "chat"
            ? "Message TSV AI..."
            : "Describe a task for TSV AI to complete...";
    }

    agentProgress?.classList.add("hidden");

    if (progressSteps) {
        progressSteps.innerHTML = "";
    }

    messageInput?.focus();
}

chatModeBtn?.addEventListener("click", () => setMode("chat"));
agentModeBtn?.addEventListener("click", () => setMode("agent"));

chatNav?.addEventListener("click", () => setMode("chat"));
agentNav?.addEventListener("click", () => setMode("agent"));


// 6. SAFE HTML ESCAPING

function escapeHTML(text) {
    return String(text).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}


// 7. INLINE MARKDOWN

function renderInline(text) {
    let result = escapeHTML(text);
    const placeholders = [];

    function protect(html) {
        const index = placeholders.length;
        placeholders.push(html);
        return `%%INLINE${index}%%`;
    }

    result = result.replace(/`([^`]+)`/g, (_, code) => {
        return protect(`<code>${code}</code>`);
    });

    result = result.replace(
        /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/gi,
        (match, label, url) => {
            try {
                const parsed = new URL(url);

                if (!["http:", "https:"].includes(parsed.protocol)) {
                    return label;
                }

                return protect(
                    `<a href="${escapeHTML(parsed.href)}" target="_blank" rel="noopener noreferrer">${label}</a>`
                );
            } catch (error) {
                return label;
            }
        }
    );

    result = result.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    result = result.replace(/__(.+?)__/g, "<strong>$1</strong>");
    result = result.replace(/\*([^*]+)\*/g, "<em>$1</em>");

    placeholders.forEach((html, index) => {
        result = result.replace(`%%INLINE${index}%%`, html);
    });

    return result;
}


// 8. MARKDOWN BLOCK RENDERER

function renderMarkdown(content) {
    const source = String(content || "").replace(/\r\n/g, "\n");

    const lines = source.split("\n");
    const output = [];

    let paragraph = [];
    let listType = null;
    let quoteLines = [];
    let codeLines = [];
    let insideCode = false;

    function flushParagraph() {
        if (!paragraph.length) return;

        output.push(
            `<p>${paragraph.map(renderInline).join("<br>")}</p>`
        );

        paragraph = [];
    }

    function closeList() {
        if (!listType) return;

        output.push(`</${listType}>`);
        listType = null;
    }

    function flushQuote() {
        if (!quoteLines.length) return;

        output.push(
            `<blockquote>${quoteLines.map(renderInline).join("<br>")}</blockquote>`
        );

        quoteLines = [];
    }

    function flushCode() {
        output.push(
            `<pre><code>${codeLines.join("\n")}</code></pre>`
        );

        codeLines = [];
    }

    function flushBlocks() {
        flushParagraph();
        closeList();
        flushQuote();
    }

    for (const originalLine of lines) {
        const line = originalLine.trim();

        if (line.startsWith("```")) {
            if (!insideCode) {
                flushBlocks();
                insideCode = true;
            } else {
                flushCode();
                insideCode = false;
            }

            continue;
        }

        if (insideCode) {
            codeLines.push(escapeHTML(originalLine));
            continue;
        }

        if (!line) {
            flushBlocks();
            continue;
        }

        const heading = line.match(/^(#{1,3})\s+(.+)$/);

        if (heading) {
            flushBlocks();

            const level = heading[1].length;

            output.push(
                `<h${level}>${renderInline(heading[2])}</h${level}>`
            );

            continue;
        }

        const quote = line.match(/^>\s?(.*)$/);

        if (quote) {
            flushParagraph();
            closeList();
            quoteLines.push(quote[1]);
            continue;
        } else {
            flushQuote();
        }

        const unordered = line.match(/^[-*+]\s+(.+)$/);
        const ordered = line.match(/^\d+[.)]\s+(.+)$/);

        if (unordered || ordered) {
            flushParagraph();

            const nextType = unordered ? "ul" : "ol";

            if (listType !== nextType) {
                closeList();
                listType = nextType;
                output.push(`<${listType}>`);
            }

            const item = unordered ? unordered[1] : ordered[1];

            output.push(`<li>${renderInline(item)}</li>`);
            continue;
        }

        closeList();
        paragraph.push(line);
    }

    flushBlocks();

    if (insideCode) {
        flushCode();
    }

    return output.join("\n");
}


// 9. WELCOME SCREEN

function hideWelcome() {
    welcomeSection?.classList.add("hidden");
}

function showWelcome() {
    welcomeSection?.classList.remove("hidden");
}


// 10. DISPLAY MESSAGES

function appendMessage(role, content) {
    if (!messagesContainer) return null;

    hideWelcome();

    const messageElement = document.createElement("div");
    messageElement.className = `message ${role}`;

    const avatar = document.createElement("div");
    avatar.className = "message-avatar";

    const messageContent = document.createElement("div");
    messageContent.className = "message-content";

    if (role === "user") {
        messageContent.textContent = String(content || "");
    } else {
        const safeContent = normalizeTSVIdentity(content);
        messageContent.innerHTML = renderMarkdown(safeContent);
    }

    messageElement.appendChild(avatar);
    messageElement.appendChild(messageContent);

    messagesContainer.appendChild(messageElement);

    scrollToBottom();

    return messageElement;
}


// 11. THINKING ANIMATION

function showThinking() {
    if (!messagesContainer) return;

    hideWelcome();

    thinkingMessage = document.createElement("div");
    thinkingMessage.className = "message assistant";

    const avatar = document.createElement("div");
    avatar.className = "message-avatar";

    const content = document.createElement("div");
    content.className = "message-content";

    const dots = document.createElement("div");
    dots.className = "ai-thinking";

    for (let i = 0; i < 3; i++) {
        const dot = document.createElement("span");
        dots.appendChild(dot);
    }

    content.appendChild(dots);

    thinkingMessage.appendChild(avatar);
    thinkingMessage.appendChild(content);

    messagesContainer.appendChild(thinkingMessage);

    scrollToBottom();
}

function hideThinking() {
    if (thinkingMessage) {
        thinkingMessage.remove();
        thinkingMessage = null;
    }
}


// 12. SCROLL CHAT TO BOTTOM

function scrollToBottom() {
    requestAnimationFrame(() => {
        const chatArea = document.getElementById("chatArea");

        if (chatArea) {
            chatArea.scrollTop = chatArea.scrollHeight;
        }

        window.scrollTo({
            top: document.body.scrollHeight,
            behavior: "smooth"
        });
    });
}


// 13. API REQUEST FUNCTION

async function sendAPIRequest(endpoint, payload) {
    const response = await fetch(`${API_BASE}${endpoint}`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
    });

    let data;

    try {
        data = await response.json();
    } catch (error) {
        throw new Error(
            `Server returned an invalid response. HTTP ${response.status}`
        );
    }

    if (!response.ok || data.status === "error") {
        throw new Error(
            data.message || `Request failed. HTTP ${response.status}`
        );
    }

    return data;
}


// 14. SEND MESSAGE TO TSV AI

async function sendMessage(message) {
    const userMessage = String(message || "").trim();

    if (!userMessage || isLoading) return;

    if (userMessage.length > 4000) {
        appendMessage(
            "assistant",
            "Please keep your message under 4000 characters."
        );
        return;
    }

    const previousHistory = conversation.slice(-10);

    appendMessage("user", userMessage);

    conversation.push({
        role: "user",
        content: userMessage
    });

    isLoading = true;

    if (sendBtn) sendBtn.disabled = true;
    if (messageInput) messageInput.disabled = true;

    showThinking();

    try {
        let endpoint = "/api/chat";

        if (currentMode === "agent") {
            endpoint = "/api/agent";
        }

        const data = await sendAPIRequest(endpoint, {
            message: userMessage,
            history: previousHistory
        });

        console.log("TSV AI endpoint:", endpoint);
        console.log("TSV AI backend response:", data);

        hideThinking();

        let reply = data.reply || "TSV AI did not return a response.";

        // Correct assistant identity before displaying the reply.
        reply = normalizeTSVIdentity(reply, userMessage);

        appendMessage("assistant", reply);

        conversation.push({
            role: "assistant",
            content: reply
        });

    } catch (error) {
        hideThinking();

        console.error("TSV AI API Error:", error);

        appendMessage(
            "assistant",
            `**Sorry! TSV AI couldn't complete your request.**

**Actual error:** ${error.message}

Please check the backend terminal for more details.`
        );

        conversation.pop();

    } finally {
        hideThinking();

        isLoading = false;

        if (sendBtn) sendBtn.disabled = false;

        if (messageInput) {
            messageInput.disabled = false;
            messageInput.focus();
        }

        scrollToBottom();
    }
}


// 15. CHAT FORM SUBMIT

chatForm?.addEventListener("submit", async function (event) {
    event.preventDefault();

    if (isLoading || !messageInput) return;

    const message = messageInput.value.trim();

    if (!message) return;

    messageInput.value = "";
    messageInput.style.height = "auto";

    await sendMessage(message);
});


// 16. ENTER TO SEND

messageInput?.addEventListener("keydown", function (event) {
    if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();

        if (chatForm && !isLoading) {
            chatForm.requestSubmit();
        }
    }
});


// 17. TEXTAREA AUTO RESIZE

messageInput?.addEventListener("input", function () {
    this.style.height = "auto";

    this.style.height = Math.min(
        this.scrollHeight,
        150
    ) + "px";
});


// 18. SUGGESTION CARDS

document.querySelectorAll(".suggestion-card").forEach(card => {
    card.addEventListener("click", () => {
        const prompt = card.dataset.prompt;

        if (!prompt || isLoading) return;

        if (messageInput) {
            messageInput.value = prompt;
            messageInput.focus();
            messageInput.style.height = "auto";
        }

        chatForm?.requestSubmit();
    });
});


// 19. NEW CHAT

function startNewChat() {
    if (isLoading) return;

    conversation = [];

    if (messagesContainer) {
        messagesContainer.innerHTML = "";
    }

    hideThinking();

    agentProgress?.classList.add("hidden");

    if (progressSteps) {
        progressSteps.innerHTML = "";
    }

    showWelcome();

    setMode("chat");

    if (messageInput) {
        messageInput.value = "";
        messageInput.style.height = "auto";
        messageInput.focus();
    }
}

newChatBtn?.addEventListener("click", startNewChat);


// 20. LOAD CHAT HISTORY

async function loadChatHistory() {
    if (isLoading) return;

    try {
        const response = await fetch(`${API_BASE}/api/chat/history`, {
            method: "GET",
            headers: {
                "Accept": "application/json"
            }
        });

        const data = await response.json();

        if (!response.ok || data.status === "error") {
            throw new Error(
                data.message || "Could not load chat history."
            );
        }

        const history = Array.isArray(data.history)
            ? data.history
            : [];

        if (!history.length) {
            appendMessage(
                "assistant",
                "Your chat history is empty. Start a new conversation!"
            );
            return;
        }

        conversation = [];

        messagesContainer.innerHTML = "";
        hideWelcome();

        history.forEach(item => {
            if (
                !item ||
                !["user", "assistant"].includes(item.role)
            ) {
                return;
            }

            const content = item.content || item.message || "";

            const displayContent = item.role === "assistant"
                ? normalizeTSVIdentity(content)
                : content;

            appendMessage(item.role, displayContent);

            conversation.push({
                role: item.role,
                content: displayContent
            });
        });

        scrollToBottom();

    } catch (error) {
        console.error("Chat history error:", error);

        appendMessage(
            "assistant",
            `Could not load chat history: ${error.message}`
        );
    }
}

historyNav?.addEventListener("click", loadChatHistory);


// 21. HIDE INTERNAL AGENT DETAILS

function hideAgentDetails() {
    agentProgress?.classList.add("hidden");

    if (progressSteps) {
        progressSteps.innerHTML = "";
    }

    document.querySelectorAll(
        ".agent-progress, .progress-heading, .progress-step, .tool-status"
    ).forEach(element => {
        element.classList.add("hidden");
    });
}

hideAgentDetails();


// 22. INITIAL APPLICATION SETUP

function initializeTSVAI() {
    console.log("✦ TSV AI initialized successfully.");
    console.log("Backend URL:", window.location.origin);
    console.log("Current mode:", currentMode);

    setMode("chat");

    if (messageInput) messageInput.disabled = false;
    if (sendBtn) sendBtn.disabled = false;

    fetch(`${API_BASE}/health`)
        .then(response => {
            if (!response.ok) {
                throw new Error("Backend health check failed.");
            }

            return response.json();
        })
        .then(data => {
            console.log("TSV AI Backend:", data);
        })
        .catch(error => {
            console.error("Backend connection error:", error);
        });
}


// START TSV AI

initializeTSVAI();
