"""Loopback provider double. Never contacts Gemini."""
import argparse
import io
import tempfile
import time
import json
import os

import uvicorn

import main

pilot = False


def respond(request, timeout):
    prompt = json.loads(json.loads(request.data)["contents"][0]["parts"][0]["text"])
    if prompt["settings"]["instructions"] == "Simulate provider timeout":
        raise TimeoutError()
    if prompt["settings"]["instructions"] == "Delay fixture":
        time.sleep(2)
    elif not pilot:
        assert prompt["settings"]["instructions"] == "Focus on light"
    sections = []
    for index, passage in prompt["passages"].items():
        quote = passage.splitlines()[-1]
        if not 8 <= len(quote) <= 500:
            quote = passage[:500]
        sections.append({
            "title": "Review " + index, "text": quote,
            "evidence": [{"passage": int(index), "excerpt": quote}],
            "question": "Can you recall the key point?", "answer": quote, "supplement": "",
        })
    draft = {"title": "Fixture guide", "sections": sections}
    output = {"candidates":[{"content":{"parts":[{"text":json.dumps(draft)}]}}]}
    return io.BytesIO(json.dumps(output).encode())


if __name__ == "__main__":
    main.urlopen = respond
    os.environ["GEMINI_API_KEY"] = "local-fixture"
    parser = argparse.ArgumentParser()
    parser.add_argument("--pilot", action="store_true")
    pilot = parser.parse_args().pilot
    if pilot:
        if not os.getenv("CORTEX_JOB_DIR") or not os.getenv("CORTEX_WEB_SECRET"):
            raise SystemExit("Set CORTEX_JOB_DIR and CORTEX_WEB_SECRET")
    else:
        folder = tempfile.TemporaryDirectory()
        os.environ["CORTEX_JOB_DIR"] = folder.name
    uvicorn.run(main.app, host="127.0.0.1", port=18743)
