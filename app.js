const backendUrl = "http://127.0.0.1:8000"; // Assuming FastAPI runs here

// Elements
const chatInput = document.getElementById("chat-input");
const promptInput = document.getElementById("prompt-input");
const voiceBtn = document.getElementById("voice-button");
const sendBtn = document.getElementById("send-btn");
const paintBtn = document.getElementById("paint-button");
const chatOutputBox = document.getElementById("chat-output-box");
const imageOutputBox = document.getElementById("image-output-box");
const generatedImage = document.getElementById("generated-image");
const placeholderText = document.querySelector(".placeholder-text");

// Web Speech API
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition;

if (typeof SpeechRecognition !== 'undefined') {
    recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        chatInput.value = transcript;
        voiceBtn.style.background = "#2a1610"; // reset color
    };

    recognition.onerror = (event) => {
        console.error("Speech recognition error", event.error);
        voiceBtn.style.background = "#2a1610";
    };

    recognition.onend = () => {
        voiceBtn.style.background = "#2a1610";
    }
} else {
    console.warn("Speech recognition is not supported in this browser.");
}

// Event Listeners
voiceBtn.addEventListener("click", () => {
    if (recognition) {
        recognition.start();
        voiceBtn.style.background = "#e6a845"; // highlight
    } else {
        alert("Your browser does not support Speech Recognition.");
    }
});

sendBtn.addEventListener("click", sendMessage);
chatInput.addEventListener("keypress", (e) => {
    if (e.key === "Enter") {
        sendMessage();
    }
});

paintBtn.addEventListener("click", generateImage);
promptInput.addEventListener("keypress", (e) => {
    if (e.key === "Enter") {
        generateImage();
    }
});


// Functions
function appendMessage(role, text) {
    const msgDiv = document.createElement("div");
    msgDiv.classList.add("message");
    
    if (role === "user") {
        msgDiv.classList.add("user-msg");
        msgDiv.innerHTML = `<b>YOU:</b> ${text}`;
    } else {
        msgDiv.classList.add("bot-msg");
        msgDiv.innerHTML = `<b>MUNCH:</b> ${text}`;
    }
    
    chatOutputBox.appendChild(msgDiv);
    chatOutputBox.scrollTop = chatOutputBox.scrollHeight;
}

async function sendMessage() {
    const text = chatInput.value.trim();
    if (!text) return;

    appendMessage("user", text);
    chatInput.value = "";

    try {
        const res = await fetch(`http://127.0.0.1:8000/chat`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ message: text })
        });

        if (res.ok) {
            const data = await res.json();
            appendMessage("bot", data.reply);
        } else {
            appendMessage("bot", "Error connecting to bot.");
        }
    } catch (err) {
        console.error(err);
        appendMessage("bot", "Error connecting to backend.");
    }
}

async function generateImage() {
    const promptText = promptInput.value.trim();
    if (!promptText) return;

    placeholderText.style.display = "block";
    placeholderText.innerText = "Generating image... Please wait.";
    generatedImage.style.display = "none";

    try {
        const res = await fetch(`http://127.0.0.1:8000/paint`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ prompt: promptText })
        });

        if (res.ok) {
            const data = await res.json();
            generatedImage.src = `data:image/jpeg;base64,${data.image_b64}`;
            generatedImage.style.display = "block";
            placeholderText.style.display = "none";
        } else {
            placeholderText.innerText = "Error generating image.";
        }
    } catch (err) {
        console.error(err);
        placeholderText.innerText = "Error connecting to backend.";
    }
}