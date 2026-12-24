"""Test-only local provider double. Never contacts Gemini."""
import io
import tempfile
import time
import json
import os

import uvicorn

import main


def respond(request, timeout):
    prompt = json.loads(json.loads(request.data)["contents"][0]["parts"][0]["text"])
    if prompt["settings"]["instructions"] == "Simulate provider timeout":
        raise TimeoutError()
    if prompt["settings"]["instructions"] == "Delay fixture":
        time.sleep(2)
    else:
        assert prompt["settings"]["instructions"] == "Focus on light"
    sections = []
    for index, passage in prompt["passages"].items():
        quote = passage.splitlines()[-1]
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
    folder = tempfile.TemporaryDirectory()
    os.environ["CORTEX_JOB_DIR"] = folder.name
    uvicorn.run(main.app, host="127.0.0.1", port=18743)
