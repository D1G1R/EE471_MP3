from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import base64
from io import BytesIO
import torch
from transformers import pipeline
from diffusers import StableDiffusionPipeline
import warnings
import logging

# Uyarıları gizlemek için
logging.getLogger("transformers").setLevel(logging.ERROR)
warnings.filterwarnings("ignore")

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Cihaz belirleme (Eğer CUDA yoksa CPU kullanacak, ama çok yavaş olur)
device = "cuda" if torch.cuda.is_available() else "cpu"
dtype = torch.float16 if torch.cuda.is_available() else torch.float32

print(f"Modeller Yükleniyor... Kullanılan Cihaz: {device.upper()}")

# 1. Chatbot Modeli Kurulumu (SmolLM2-360M)
chatbot_pipe = pipeline(
    "text-generation", 
    model="HuggingFaceTB/SmolLM2-360M-Instruct", 
    torch_dtype=dtype,
    device=0 if device == "cuda" else -1
)

# 2. Resim Üretim Modeli Kurulumu (Stable Diffusion v1-5)
sd_pipe = StableDiffusionPipeline.from_pretrained(
    "runwayml/stable-diffusion-v1-5", 
    torch_dtype=dtype
).to(device)

if device == "cuda":
    # VRAM'i korumak için SD modelinde attention slicing açılır
    sd_pipe.enable_attention_slicing()

print("Modeller Başarıyla Yüklendi!")

class ChatRequest(BaseModel):
    message: str

class ChatResponse(BaseModel):
    reply: str

class PaintRequest(BaseModel):
    prompt: str

class PaintResponse(BaseModel):
    image_b64: str

# Sohbet geçmişi
conversation_history = [
    {"role": "system", "content": "You are Edvard Munch, a famous expressionist artist. You are speaking to a fan. Keep your answers brief, somewhat dramatic, and related to art."}
]

@app.post("/chat", response_model=ChatResponse)
def chat_endpoint(req: ChatRequest):
    conversation_history.append({"role": "user", "content": req.message})
    
    try:
        # Transformers pipeline üzerinden mesajları geçirme
        result = chatbot_pipe(
            conversation_history, 
            max_new_tokens=80,
            do_sample=True,
            temperature=0.7
        )
        
        reply_text = result[0]['generated_text'][-1]['content']
        conversation_history.append({"role": "assistant", "content": reply_text})
        
        return {"reply": reply_text}

    except Exception as e:
        print("Chat Error:", str(e))
        raise HTTPException(status_code=500, detail="Mesaj üretilirken hata oluştu.")


@app.post("/paint", response_model=PaintResponse)
def paint_endpoint(req: PaintRequest):
    try:
        # Diffusers ile resmi üret
        image = sd_pipe(req.prompt, num_inference_steps=20).images[0]
        
        buffered = BytesIO()
        image.save(buffered, format="JPEG")
        img_str = base64.b64encode(buffered.getvalue()).decode("utf-8")
        
        return {"image_b64": img_str}

    except Exception as e:
        print("Paint Error:", str(e))
        raise HTTPException(status_code=500, detail="Resim üretilirken hata oluştu.")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)