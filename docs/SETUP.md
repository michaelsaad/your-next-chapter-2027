# One-time setup of the local tools

These files total about 7.5 GB, so they are not in git. You need the internet only for this part. Run every command from the project folder.

The live setup was tested on a laptop with 16 GB of RAM and an NVIDIA RTX 3050 Ti (4 GB).

## 1. The reading model (Ollama)

1. Install [Ollama](https://ollama.com/download).
2. Download `gemma-4-E4B-it-Q4_K_M.gguf` (5.0 GB) from [unsloth/gemma-4-E4B-it-GGUF](https://huggingface.co/unsloth/gemma-4-E4B-it-GGUF). The `mmproj` files are for images and are not needed.
3. Next to that file, create a text file named `Modelfile`:

   ```
   FROM ./gemma-4-E4B-it-Q4_K_M.gguf
   TEMPLATE {{ .Prompt }}
   RENDERER gemma4
   PARSER gemma4
   PARAMETER stop <turn|>
   ```

4. In that folder, create the model under the name the app expects:

   ```powershell
   ollama create gemma4-e4b -f Modelfile
   ```

The app loads the model when it opens. الإعدادات shows whether it is ready, and lets you change the model name or address.

## 2. Speech to text (whisper.cpp)

1. From the [whisper.cpp releases](https://github.com/ggml-org/whisper.cpp/releases), download a Windows x64 build:
   - **NVIDIA card:** the CUDA 12 build. Its name contains `cublas-12` or `win-cuda-12`.
   - **No NVIDIA card:** `whisper-bin-x64.zip`. It is much slower, and the live preview may stop.
2. Copy `whisper-server.exe` and all the `.dll` files into `whisper/`.
3. Download [`ggml-large-v3-q5_0.bin`](https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-large-v3-q5_0.bin) (1.1 GB) into the same folder.

Keep only one `ggml-*.bin` file there, because the app uses the first one it finds. It starts the server by itself on `127.0.0.1:8765` and stops it on exit.

## 3. Background removal (cutout)

`cutout/worker.cjs` is part of this project. Its package and model are installed beside it:

```powershell
npm install --prefix cutout @imgly/background-removal-node@1.4.5
```

This package is licensed under the AGPL-3.0. Check its terms before giving the built app to anyone else.

## 4. Photos (optional)

Put one image per person in a folder, named after the person, then use «استورد صور من فولدر» in the organisers' panel. Keep that folder inside `private/`, which git ignores.

PNG and JPG files are cropped to a square. WebP files are used exactly as they are.

## 5. Your own names and logos (optional)

Create a `branding/` folder in the project. Git ignores it, and the app works without it.

- `logo-1.png` and `logo-2.png`: square logos for the start screen, cards and permit.
- `brand.json`: any of the fields listed in `src/shared/brand.ts`, for example:

  ```json
  { "name": "My event", "subtitle": "سنة جديدة 2027", "team": "منظمين" }
  ```

They are read when the app is built, so restart `npm run dev` or build again after a change.

## Check that it works

1. Open the app, then the organisers' panel, then الإعدادات. The model and the speech tool should both show a green line.
2. Load the demo people from the same page and look at the wall.
3. Record one answer yourself, then clear the demo people and your own test entry.
