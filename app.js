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

// Web Speech API is replaced with MediaRecorder + Whisper backend API
let mediaRecorder;
let audioChunks = [];
let isRecording = false;

// Request permission ONCE when the app loads
navigator.mediaDevices.getUserMedia({ audio: true })
    .then(stream => {
        mediaRecorder = new MediaRecorder(stream);
        
        mediaRecorder.ondataavailable = (event) => {
            if (event.data.size > 0) {
                audioChunks.push(event.data);
            }
        };

        mediaRecorder.onstop = sendAudioToBackend;
    })
    .catch(err => {
        console.error("Microphone access denied:", err);
        alert("Please grant microphone permissions in your browser.");
    });

// Event Listeners
voiceBtn.addEventListener("click", () => {
    if (!mediaRecorder) {
        alert("Microphone is not initialized.");
        return;
    }

    if (isRecording) {
        // Stop recording
        mediaRecorder.stop();
        voiceBtn.style.background = "#1f110c"; // reset color
        isRecording = false;
        chatInput.value = "Transcribing...";
        chatInput.disabled = true;
    } else {
        // Start recording
        audioChunks = [];
        mediaRecorder.start();
        voiceBtn.style.background = "#e6a845"; // highlight while recording
        isRecording = true;
        chatInput.value = "Listening... Click mic again to stop.";
    }
});

async function sendAudioToBackend() {
    const audioBlob = new Blob(audioChunks, { type: "audio/webm" });
    
    const reader = new FileReader();
    reader.readAsDataURL(audioBlob);
    reader.onloadend = async () => {
        const base64Audio = reader.result.split(',')[1];
        
        try {
            const res = await fetch(`${backendUrl}/transcribe`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ audio_b64: base64Audio })
            });

            if (res.ok) {
                const data = await res.json();
                chatInput.value = data.text;
            } else {
                chatInput.value = "";
                alert("Error transcribing audio.");
            }
        } catch (err) {
            console.error(err);
            chatInput.value = "";
            alert("Error connecting to backend for transcription.");
        } finally {
            chatInput.disabled = false;
        }
    };
}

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