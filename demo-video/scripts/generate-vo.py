import asyncio
import json
from pathlib import Path
import edge_tts
from mutagen.mp3 import MP3

OUT_DIR = Path(__file__).resolve().parent.parent / "public" / "audio"
OUT_DIR.mkdir(parents=True, exist_ok=True)

VOICES = ["en-US-AndrewNeural", "en-US-BrianNeural", "en-US-ChristopherNeural", "en-US-GuyNeural"]
RATE = "+6%"

SCENES = [
    {
        "id": "scene1",
        "text": "Every time you pay a contractor in USDC, you publish your exact rates and burn rate for anyone to read.",
    },
    {
        "id": "scene2",
        "text": "Imagine paying a Solidity dev four thousand dollars in stablecoins. Two hours later, another vendor checks your wallet history and uses that exact number as leverage. Hide everything with a privacy mixer, and your accountant gets blocked at tax season.",
    },
    {
        "id": "scene3",
        "text": "So I built SealEscrow on BSC Testnet to fix both. First, lock the milestone funds in encrypted cUSDC. On the block explorer, the public sees the transaction, but the contract amount stays hidden. Second, the contractor verifies the funds are actually locked before starting work. Third, when tax season hits, delegate read-only access to your accountant with an expiration date, and revoke it anytime.",
    },
    {
        "id": "scene4",
        "text": "I need 10 early Web3 founders to test this demo with fake funds in 5 minutes. Comment or DM TRACKER for my free Stablecoin Invoice Tracker sheet plus the testnet sandbox link.",
    },
]

async def synth_scene(scene: dict, voice: str):
    out_mp3 = OUT_DIR / f"{scene['id']}.mp3"
    communicate = edge_tts.Communicate(
        scene["text"],
        voice,
        rate=RATE,
        boundary="WordBoundary",
    )
    words = []
    audio_bytes = bytearray()
    async for chunk in communicate.stream():
        if chunk["type"] == "audio":
            audio_bytes.extend(chunk["data"])
        elif chunk["type"] == "WordBoundary":
            start_sec = chunk["offset"] / 10_000_000.0
            dur_sec = chunk["duration"] / 10_000_000.0
            words.append({
                "text": chunk["text"],
                "start": round(start_sec, 3),
                "end": round(start_sec + dur_sec, 3),
            })

    if len(audio_bytes) < 1000:
        raise RuntimeError("Empty audio received")

    out_mp3.write_bytes(bytes(audio_bytes))
    mp3_dur = MP3(str(out_mp3)).info.length
    return {
        "id": scene["id"],
        "voice": voice,
        "text": scene["text"],
        "file": f"audio/{scene['id']}.mp3",
        "durationSec": round(mp3_dur, 3),
        "words": words,
    }

async def main():
    # Generate all 4 scenes with the SAME voice so tone stays 100% consistent
    for voice in VOICES:
        print(f"Trying voice: {voice}", flush=True)
        try:
            results = []
            for scene in SCENES:
                print(f"  -> {scene['id']}...", flush=True)
                info = await asyncio.wait_for(synth_scene(scene, voice), timeout=35)
                print(f"  [OK] {scene['id']}: {info['durationSec']:.2f}s | {len(info['words'])} words", flush=True)
                results.append(info)
                await asyncio.sleep(0.5)

            total = sum(r["durationSec"] for r in results)
            manifest_path = OUT_DIR / "timing.json"
            manifest_path.write_text(json.dumps({
                "voice": voice,
                "rate": RATE,
                "totalSpeechSec": round(total, 3),
                "scenes": results,
            }, indent=2), encoding="utf-8")
            print(f"SUCCESS voice={voice} TOTAL_SPEECH_SEC={total:.2f}", flush=True)
            return
        except Exception as err:
            print(f"Voice {voice} failed: {err}", flush=True)
            await asyncio.sleep(1.5)

    raise RuntimeError("All voices failed")

if __name__ == "__main__":
    asyncio.run(main())
