"""A LangChain agent with one tool. Only base_url is special.

pip install langchain langchain-openai
"""

import os

from langchain.agents import create_agent
from langchain_openai import ChatOpenAI


def stock(item: str) -> str:
    """Look up how many of an item are in stock."""
    return {"apples": "12", "pears": "0"}.get(item.lower(), "unknown item")


model = ChatOpenAI(model=os.environ.get("MODEL", "llama3.2"), base_url="http://127.0.0.1:11435/v1", api_key="unused")
agent = create_agent(model, tools=[stock])
result = agent.invoke({"messages": [{"role": "user", "content": "Use the stock tool: how many apples do we have?"}]})
print(result["messages"][-1].text)
