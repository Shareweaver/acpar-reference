"""LlamaIndex, through its Ollama connection. Only base_url is special.

pip install llama-index-llms-ollama
"""

import os

from llama_index.llms.ollama import Ollama

llm = Ollama(model=os.environ.get("MODEL", "llama3.2"), base_url="http://127.0.0.1:11435", request_timeout=300)
print(llm.complete("Say hello in five words."))
