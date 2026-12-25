"""A CrewAI agent with one task. Only base_url is special.

pip install crewai
"""

import os

from crewai import LLM, Agent, Crew, Task

llm = LLM(model="openai/" + os.environ.get("MODEL", "llama3.2"), base_url="http://127.0.0.1:11435/v1", api_key="unused")
writer = Agent(role="Writer", goal="Write short greetings", backstory="You are friendly.", llm=llm)
task = Task(description="Say hello in five words.", expected_output="One short greeting", agent=writer)
print(Crew(agents=[writer], tasks=[task]).kickoff())
